"""AURA API: AI orchestration, entitlements, subscription webhooks and account deletion."""
from __future__ import annotations

import hashlib
import hmac
import json
import logging
import re
import time
from datetime import datetime, timezone
from typing import Callable

import anthropic
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .auth import Caller, caller, user
from .config import Settings, get_settings
from .content import CHANGE_KINDS, SPECIALISTS, routes
from .llm import Usage, get_claude
from .safety import screen_input, validate_output
from .store import Burst, MemoryStore, SupabaseStore, entitlement_from_row

log = logging.getLogger("aura")

# ───────────── app state (replaceable in tests) ─────────────
class State:
    store = None
    claude_factory: Callable | None = None
    burst = Burst()
    cache: dict[str, tuple[float, dict]] = {}
    spend: tuple[float, float] = (0.0, 0.0)  # (checked_at, usd)


def get_store():
    if State.store is None:
        s = get_settings()
        State.store = SupabaseStore(s.supabase_url, s.supabase_service_key) if s.supabase_enabled else MemoryStore()
    return State.store


def get_ai():
    s = get_settings()
    if State.claude_factory:
        return State.claude_factory()
    if not s.anthropic_api_key:
        return None
    return get_claude(s.anthropic_api_key)


app = FastAPI(title="AURA API", version="1.0.0", docs_url="/docs")
app.add_middleware(CORSMiddleware, allow_origins=get_settings().allowed_origins, allow_methods=["GET", "POST", "DELETE"],
                   allow_headers=["Authorization", "Content-Type", "X-Device-Id"])


@app.get("/health")
def health():
    s = get_settings()
    return {"ok": True, "ai": bool(s.anthropic_api_key) or State.claude_factory is not None, "database": s.supabase_enabled, "images": bool(s.image_provider)}


# ───────────── chat ─────────────
class HistoryItem(BaseModel):
    role: str
    text: str = Field(max_length=4000)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    history: list[HistoryItem] = Field(default_factory=list, max_length=20)
    context: dict = Field(default_factory=dict)


def _is_premium(c: Caller, store) -> bool:
    return bool(c.user_id) and entitlement_from_row(store.get_subscription(c.user_id))["premium"]


def _monthly_spend(store) -> float:
    checked, usd = State.spend
    if time.time() - checked > 60:
        try:
            usd = store.spend_this_month()
        except Exception:
            pass
        State.spend = (time.time(), usd)
    return usd


def to_client_actions(raw: list) -> list[dict]:
    out, allowed = [], routes()
    for a in (raw or [])[:6]:
        if len(out) >= 2:
            break
        label = str(a.get("label") or "").strip()[:40]
        if a.get("type") == "navigate" and a.get("route") in allowed:
            out.append({"type": "navigate", "route": a["route"], "label": label or f"Open {allowed[a['route']]}"})
        elif a.get("type") == "apply" and a.get("change_kind") in CHANGE_KINDS:
            kind = a["change_kind"]
            if kind == "set_days_per_week":
                days = max(1, min(6, int(a.get("days") or 3)))
                out.append({"type": "apply", "change": {"kind": kind, "days": days}, "label": label or f"Switch to {days} days",
                            "confirmText": f"Change your plan to {days} training day{'s' if days > 1 else ''} per week?"})
            elif kind == "gentle_restart":
                out.append({"type": "apply", "change": {"kind": kind}, "label": label or "Set up gentle restart",
                            "confirmText": "For the next 7 days, reduce each workout by one set per exercise?"})
            else:
                out.append({"type": "apply", "change": {"kind": kind}, "label": label or "Move to tomorrow", "confirmText": "Move today's workout to tomorrow?"})
    return out


@app.post("/v1/chat")
def chat(body: ChatIn, c: Caller = Depends(caller), settings: Settings = Depends(get_settings)):
    store = get_store()
    msg = re.sub(r"\s+", " ", body.message).strip()

    flagged = screen_input(msg)
    if flagged:
        return {"reply": flagged[1], "actions": [], "source": "safety"}

    ai = get_ai()
    if ai is None:
        raise HTTPException(503, "AI is not configured.")  # the app falls back to its offline answers

    if not State.burst.allow(c.key, settings.burst_per_minute):
        raise HTTPException(429, "Too many messages at once. Please wait a moment.")
    premium = _is_premium(c, store)
    limit = settings.premium_daily if premium else settings.free_daily
    if store.count_today(c.user_id, c.device_id) >= limit:
        raise HTTPException(429, "Daily AI message limit reached.")
    if _monthly_spend(store) >= settings.monthly_budget_usd:
        store.log_error("monthly AI budget reached")
        raise HTTPException(503, "AI is paused.")

    ctx = body.context if isinstance(body.context, dict) else {}
    minor = bool(ctx.get("minor"))
    usages: list[Usage] = []
    try:
        specialist, complexity, u = ai.route(msg)
        usages.append(u)
        if specialist not in SPECIALISTS:
            specialist = "guide"

        cache_key = None
        if specialist == "guide" and not body.history:
            cache_key = hashlib.sha256(f"guide|{msg.lower()}".encode()).hexdigest()
            hit = State.cache.get(cache_key)
            if hit and time.time() - hit[0] < 6 * 3600:
                store.record_usage({"user_id": c.user_id, "device_id": c.device_id, "kind": "chat", "specialist": specialist, "cached": True, "cost_usd": 0})
                return hit[1]

        data, u, refused = ai.answer(specialist, complexity, msg, [h.model_dump() for h in body.history], ctx)
        usages.append(u)
    except anthropic.RateLimitError:
        raise HTTPException(503, "AI is busy right now.")
    except anthropic.APIStatusError as e:
        store.log_error("anthropic api error", {"status": e.status_code})
        raise HTTPException(502, "AI service error.")
    except anthropic.APIConnectionError:
        raise HTTPException(503, "AI service unreachable.")
    except (json.JSONDecodeError, KeyError, TypeError, ValueError):
        store.log_error("unparseable ai output")
        raise HTTPException(502, "AI service error.")
    finally:
        # The router call is recorded as kind 'route' (cost only); the answer call as 'chat' counts toward the daily limit.
        for i, usage in enumerate(usages):
            store.record_usage({"user_id": c.user_id, "device_id": c.device_id, "kind": "route" if i == 0 else "chat",
                                "specialist": locals().get("specialist"), "model": usage.model, "input_tokens": usage.input_tokens,
                                "output_tokens": usage.output_tokens, "cache_read_tokens": usage.cache_read_tokens, "cost_usd": usage.cost, "cached": False})

    if refused or not data.get("reply"):
        reply = {"reply": "I can't help with that one, but I'm happy to help with your training, style, routines or how to use AURA.", "actions": []}
    else:
        reply = {"reply": validate_output(str(data["reply"])[:2500], minor), "actions": to_client_actions(data.get("actions", []))}
    if cache_key and not refused:
        State.cache[cache_key] = (time.time(), reply)
        if len(State.cache) > 2000:
            State.cache.pop(next(iter(State.cache)))
    if c.user_id:
        try:
            store.save_messages(c.user_id, [{"role": "user", "text": msg, "specialist": specialist}, {"role": "assistant", "text": reply["reply"], "specialist": specialist}])
        except Exception:
            store.log_error("save_messages failed")
    return reply


# ───────────── entitlements ─────────────
@app.get("/v1/entitlements")
def entitlements(user_id: str = Depends(user)):
    return entitlement_from_row(get_store().get_subscription(user_id))


# ───────────── account deletion ─────────────
@app.delete("/v1/account", status_code=204)
def delete_account(user_id: str = Depends(user)):
    try:
        get_store().delete_user(user_id)
    except Exception:
        log.exception("account deletion failed")
        raise HTTPException(500, "Account deletion failed. Nothing was deleted; please try again.")


# ───────────── Future Self illustrations ─────────────
class ImageIn(BaseModel):
    look: dict[str, str]


@app.post("/v1/future-self/image")
def future_self_image(body: ImageIn, c: Caller = Depends(caller), settings: Settings = Depends(get_settings)):
    if not settings.image_provider:
        raise HTTPException(501, "AI illustrations are not enabled.")
    store = get_store()
    if not _is_premium(c, store):
        raise HTTPException(402, "Premium feature.")
    used = store.count_month(c.user_id, c.device_id, "image")
    if used >= settings.premium_images_per_month:
        raise HTTPException(429, "Monthly illustration allowance used.")
    # An image provider must be integrated here (none is bundled). Until then this endpoint is never reached in practice.
    raise HTTPException(501, "AI illustrations are not enabled.")


# ───────────── subscription webhooks (server-validated entitlements) ─────────────
RC_ACTIVE = {"INITIAL_PURCHASE", "RENEWAL", "PRODUCT_CHANGE", "UNCANCELLATION", "SUBSCRIPTION_EXTENDED", "TEMPORARY_ENTITLEMENT_GRANT"}
UUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")


def _ms(v) -> str | None:
    return datetime.fromtimestamp(int(v) / 1000, tz=timezone.utc).isoformat() if v else None


@app.post("/v1/webhooks/revenuecat")
async def revenuecat_webhook(request: Request, settings: Settings = Depends(get_settings)):
    if not settings.revenuecat_webhook_auth or not hmac.compare_digest(request.headers.get("authorization", ""), settings.revenuecat_webhook_auth):
        raise HTTPException(401, "unauthorised")
    payload = await request.json()
    ev = payload.get("event") or {}
    user_id = ev.get("app_user_id") or ""
    if not UUID_RE.match(user_id):
        return {"ok": True, "ignored": "anonymous app user"}
    store = get_store()
    product = ev.get("product_id") or ""
    period = "annual" if ("annual" in product or "year" in product) else "monthly"
    fresh = store.record_event({"user_id": user_id, "provider": "revenuecat", "event_type": ev.get("type", ""), "event_id": ev.get("id"),
                                "product_id": product, "period": period,
                                "price_cents": int(round(float(ev.get("price") or 0) * 100)), "currency": ev.get("currency")})
    if not fresh:
        return {"ok": True, "duplicate": True}
    t = ev.get("type")
    status = "active" if t in RC_ACTIVE else "cancelled" if t == "CANCELLATION" else "expired" if t == "EXPIRATION" else "billing_issue" if t == "BILLING_ISSUE" else None
    if status:
        store.upsert_subscription({"user_id": user_id, "provider": "revenuecat", "product_id": product, "status": status, "period": period,
                                   "expires_at": _ms(ev.get("expiration_at_ms")), "original_transaction_id": ev.get("original_transaction_id")})
    return {"ok": True}


def verify_stripe_signature(payload: bytes, header: str, secret: str, tolerance: int = 300) -> bool:
    try:
        parts = dict(p.split("=", 1) for p in header.split(",") if "=" in p)
        ts = int(parts["t"])
    except (KeyError, ValueError):
        return False
    if abs(time.time() - ts) > tolerance:
        return False
    expected = hmac.new(secret.encode(), f"{ts}.".encode() + payload, hashlib.sha256).hexdigest()
    sigs = [v for k, v in (p.split("=", 1) for p in header.split(",") if "=" in p) if k == "v1"]
    return any(hmac.compare_digest(expected, s) for s in sigs)


@app.post("/v1/webhooks/stripe")
async def stripe_webhook(request: Request, settings: Settings = Depends(get_settings)):
    raw = await request.body()
    if not settings.stripe_webhook_secret or not verify_stripe_signature(raw, request.headers.get("stripe-signature", ""), settings.stripe_webhook_secret):
        raise HTTPException(400, "invalid signature")
    ev = json.loads(raw)
    obj = (ev.get("data") or {}).get("object") or {}
    user_id = (obj.get("metadata") or {}).get("user_id", "")
    if not ev.get("type", "").startswith("customer.subscription.") or not UUID_RE.match(user_id):
        return {"ok": True, "ignored": True}
    store = get_store()
    item = ((obj.get("items") or {}).get("data") or [{}])[0]
    interval = ((item.get("price") or {}).get("recurring") or {}).get("interval")
    if not store.record_event({"user_id": user_id, "provider": "stripe", "event_type": ev["type"], "event_id": ev.get("id"),
                               "product_id": (item.get("price") or {}).get("id"), "period": "annual" if interval == "year" else "monthly"}):
        return {"ok": True, "duplicate": True}
    st = obj.get("status")
    status = {"active": "active", "trialing": "active", "past_due": "billing_issue", "canceled": "expired", "unpaid": "expired"}.get(st, "expired")
    if obj.get("cancel_at_period_end") and status == "active":
        status = "cancelled"
    end = obj.get("current_period_end") or item.get("current_period_end")
    store.upsert_subscription({"user_id": user_id, "provider": "stripe", "product_id": (item.get("price") or {}).get("id"), "status": status,
                               "period": "annual" if interval == "year" else "monthly",
                               "expires_at": datetime.fromtimestamp(int(end), tz=timezone.utc).isoformat() if end else None})
    return {"ok": True}
