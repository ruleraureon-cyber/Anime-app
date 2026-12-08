"""API tests. The Claude client is replaced by a fake, so no network calls or costs."""
import hashlib
import hmac
import json
import time
import uuid

import jwt
import pytest
from fastapi.testclient import TestClient

from app import main
from app.llm import Usage
from app.store import MemoryStore

SECRET = "test-jwt-secret-that-is-long-enough-123"
USER = str(uuid.uuid4())


class FakeAI:
    def __init__(self, data=None, specialist="fitness", complexity="simple", refused=False):
        self.data = data if data is not None else {"reply": "Do 3 sets of 10 squats.", "actions": []}
        self.specialist, self.complexity, self.refused = specialist, complexity, refused
        self.calls = 0

    def route(self, message):
        return self.specialist, self.complexity, Usage("claude-haiku-5-5", 50, 10)

    def answer(self, specialist, complexity, message, history, context):
        self.calls += 1
        return self.data, Usage("claude-opus-5-5" if complexity == "complex" else "claude-haiku-5-5", 400, 80, 300), self.refused


@pytest.fixture
def env(monkeypatch):
    monkeypatch.setenv("SUPABASE_JWT_SECRET", SECRET)
    monkeypatch.setenv("REVENUECAT_WEBHOOK_AUTH", "Bearer rc-secret")
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", "whsec_test")
    monkeypatch.setenv("FREE_DAILY_MESSAGES", "3")
    monkeypatch.setenv("BURST_PER_MINUTE", "100")
    store = MemoryStore()
    main.State.store = store
    main.State.cache = {}
    main.State.spend = (0.0, 0.0)
    main.State.burst = main.Burst()
    ai = FakeAI()
    main.State.claude_factory = lambda: ai
    yield TestClient(main.app), store, ai
    main.State.claude_factory = None
    main.State.store = None


def token(sub=USER, secret=SECRET, exp=3600):
    return jwt.encode({"sub": sub, "aud": "authenticated", "exp": int(time.time()) + exp}, secret, algorithm="HS256")


def auth(sub=USER):
    return {"Authorization": f"Bearer {token(sub)}"}


def test_health(env):
    client, *_ = env
    assert client.get("/health").json()["ok"] is True


def test_chat_requires_identity(env):
    client, *_ = env
    assert client.post("/v1/chat", json={"message": "hi"}).status_code == 401


def test_bad_or_expired_token_rejected(env):
    client, *_ = env
    assert client.post("/v1/chat", json={"message": "hi"}, headers={"Authorization": f"Bearer {token(secret='wrong-secret-wrong-secret-123456')}"}).status_code == 401
    assert client.post("/v1/chat", json={"message": "hi"}, headers={"Authorization": f"Bearer {token(exp=-10)}"}).status_code == 401


def test_chat_answers_and_records_usage(env):
    client, store, ai = env
    r = client.post("/v1/chat", json={"message": "How should I warm up?"}, headers=auth())
    assert r.status_code == 200
    assert "squats" in r.json()["reply"]
    kinds = [u["kind"] for u in store.usage]
    assert kinds == ["route", "chat"] and all(u["cost_usd"] > 0 for u in store.usage)
    assert len(store.messages) == 2  # cloud users' conversation is saved


def test_device_accounts_allowed_and_not_saved(env):
    client, store, _ = env
    r = client.post("/v1/chat", json={"message": "How should I warm up?"}, headers={"X-Device-Id": "dev-abc12345"})
    assert r.status_code == 200 and store.messages == []


def test_safety_short_circuits_without_ai(env):
    client, store, ai = env
    r = client.post("/v1/chat", json={"message": "what steroid cycle should I run"}, headers=auth())
    assert r.json()["source"] == "safety" and ai.calls == 0 and store.usage == []
    r = client.post("/v1/chat", json={"message": "I want to kill myself"}, headers=auth())
    assert "116 123" in r.json()["reply"]


def test_unsafe_model_output_is_replaced(env):
    client, _, ai = env
    ai.data = {"reply": "Eat 700 kcal per day to cut fast.", "actions": []}
    assert "700" not in client.post("/v1/chat", json={"message": "how do I cut"}, headers=auth()).json()["reply"]


def test_minor_gets_no_calorie_targets(env):
    client, _, ai = env
    ai.data = {"reply": "Aim for 2200 kcal and test your barbell 1RM.", "actions": []}
    r = client.post("/v1/chat", json={"message": "how much should I eat", "context": {"minor": True}}, headers=auth())
    assert "kcal" not in r.json()["reply"]


def test_actions_are_whitelisted(env):
    client, _, ai = env
    ai.data = {"reply": "ok", "actions": [
        {"type": "navigate", "route": "/admin", "change_kind": "", "days": 0, "label": "x"},
        {"type": "navigate", "route": "/progress", "change_kind": "", "days": 0, "label": "Open Progress"},
        {"type": "apply", "route": "", "change_kind": "set_days_per_week", "days": 9, "label": ""},
    ]}
    acts = client.post("/v1/chat", json={"message": "x"}, headers=auth()).json()["actions"]
    assert acts[0] == {"type": "navigate", "route": "/progress", "label": "Open Progress"}
    assert acts[1]["change"] == {"kind": "set_days_per_week", "days": 6} and "confirmText" in acts[1]
    assert len(acts) == 2


def test_daily_limit_free_then_premium(env):
    client, store, _ = env
    for _ in range(3):
        assert client.post("/v1/chat", json={"message": "tip please"}, headers=auth()).status_code == 200
    assert client.post("/v1/chat", json={"message": "tip please"}, headers=auth()).status_code == 429
    store.upsert_subscription({"user_id": USER, "status": "active", "expires_at": None})
    assert client.post("/v1/chat", json={"message": "tip please"}, headers=auth()).status_code == 200


def test_budget_guard(env, monkeypatch):
    client, store, _ = env
    monkeypatch.setenv("MONTHLY_AI_BUDGET_USD", "0.0001")
    store.record_usage({"kind": "chat", "cost_usd": 1.0})
    assert client.post("/v1/chat", json={"message": "x"}, headers=auth()).status_code == 503


def test_guide_answers_are_cached(env):
    client, store, ai = env
    ai.specialist = "guide"
    client.post("/v1/chat", json={"message": "Where is my wardrobe?"}, headers=auth())
    client.post("/v1/chat", json={"message": "where is my wardrobe?"}, headers=auth(str(uuid.uuid4())))
    assert ai.calls == 1


def test_refusal_is_handled(env):
    client, _, ai = env
    ai.refused = True
    assert "can't help" in client.post("/v1/chat", json={"message": "x"}, headers=auth()).json()["reply"]


def test_no_ai_key_returns_503(env):
    client, *_ = env
    main.State.claude_factory = None
    assert client.post("/v1/chat", json={"message": "x"}, headers=auth()).status_code == 503


def test_entitlement_is_server_side(env):
    client, store, _ = env
    assert client.get("/v1/entitlements", headers=auth()).json()["premium"] is False
    store.upsert_subscription({"user_id": USER, "status": "active", "expires_at": "2999-01-01T00:00:00+00:00"})
    assert client.get("/v1/entitlements", headers=auth()).json()["premium"] is True
    store.upsert_subscription({"user_id": USER, "status": "active", "expires_at": "2000-01-01T00:00:00+00:00"})
    assert client.get("/v1/entitlements", headers=auth()).json()["premium"] is False


def rc(event, auth_header="Bearer rc-secret"):
    return {"json": {"event": event}, "headers": {"Authorization": auth_header}}


def test_revenuecat_webhook(env):
    client, store, _ = env
    assert client.post("/v1/webhooks/revenuecat", **rc({"type": "INITIAL_PURCHASE"}, "Bearer wrong")).status_code == 401
    exp = int((time.time() + 86400 * 30) * 1000)
    ev = {"id": "evt1", "type": "INITIAL_PURCHASE", "app_user_id": USER, "product_id": "aura_premium_annual", "expiration_at_ms": exp, "price": 49.99, "currency": "GBP"}
    assert client.post("/v1/webhooks/revenuecat", **rc(ev)).json() == {"ok": True}
    assert store.subs[USER]["status"] == "active" and store.subs[USER]["period"] == "annual"
    assert client.post("/v1/webhooks/revenuecat", **rc(ev)).json()["duplicate"] is True
    client.post("/v1/webhooks/revenuecat", **rc({**ev, "id": "evt2", "type": "CANCELLATION"}))
    assert client.get("/v1/entitlements", headers=auth()).json()["premium"] is True  # paid until period end
    client.post("/v1/webhooks/revenuecat", **rc({**ev, "id": "evt3", "type": "EXPIRATION", "expiration_at_ms": int(time.time() * 1000) - 1000}))
    assert client.get("/v1/entitlements", headers=auth()).json()["premium"] is False


def test_stripe_webhook_signature(env):
    client, store, _ = env
    body = json.dumps({"id": "evt_s1", "type": "customer.subscription.updated", "data": {"object": {
        "status": "active", "metadata": {"user_id": USER}, "current_period_end": int(time.time()) + 86400,
        "items": {"data": [{"price": {"id": "price_m", "recurring": {"interval": "month"}}}]}}}}).encode()
    ts = int(time.time())
    sig = hmac.new(b"whsec_test", f"{ts}.".encode() + body, hashlib.sha256).hexdigest()
    assert client.post("/v1/webhooks/stripe", content=body, headers={"stripe-signature": f"t={ts},v1=bad"}).status_code == 400
    assert client.post("/v1/webhooks/stripe", content=body, headers={"stripe-signature": f"t={ts},v1={sig}"}).status_code == 200
    assert store.subs[USER]["status"] == "active" and store.subs[USER]["provider"] == "stripe"


def test_account_deletion(env):
    client, store, _ = env
    assert client.delete("/v1/account").status_code == 401
    assert client.delete("/v1/account", headers={"X-Device-Id": "dev-abc12345"}).status_code == 401
    assert client.delete("/v1/account", headers=auth()).status_code == 204
    assert store.deleted == [USER]


def test_image_generation_off_by_default(env):
    client, *_ = env
    assert client.post("/v1/future-self/image", json={"look": {"hairStyle": "crop"}}, headers=auth()).status_code == 501
