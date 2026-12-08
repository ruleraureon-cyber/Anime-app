"""Persistence for usage, subscriptions and account deletion.

SupabaseStore talks to Supabase's REST APIs with the service-role key (server only).
MemoryStore is used when Supabase isn't configured (local development and tests).
"""
from __future__ import annotations

import time
from collections import defaultdict, deque
from datetime import date, datetime, timezone

import httpx

ACTIVE_STATUSES = {"active", "grace", "cancelled", "billing_issue"}


def entitlement_from_row(row: dict | None) -> dict:
    if not row:
        return {"premium": False, "expiresAt": None}
    exp = row.get("expires_at")
    exp_dt = datetime.fromisoformat(exp.replace("Z", "+00:00")) if exp else None
    active = row.get("status") in ACTIVE_STATUSES and (exp_dt is None or exp_dt > datetime.now(timezone.utc))
    return {"premium": bool(active), "expiresAt": exp}


class Burst:
    """Per-identity short-window limiter (protects against loops and abuse)."""

    def __init__(self):
        self.hits: dict[str, deque] = defaultdict(deque)

    def allow(self, key: str, per_minute: int) -> bool:
        now = time.monotonic()
        q = self.hits[key]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= per_minute:
            return False
        q.append(now)
        return True


class MemoryStore:
    def __init__(self):
        self.usage: list[dict] = []
        self.subs: dict[str, dict] = {}
        self.events: set[str] = set()
        self.messages: list[dict] = []
        self.deleted: list[str] = []

    def count_today(self, user_id: str | None, device_id: str | None, kind: str = "chat") -> int:
        d = date.today().isoformat()
        return sum(1 for u in self.usage if u["day"] == d and u["kind"] == kind and not u.get("cached") and
                   ((user_id and u.get("user_id") == user_id) or (not user_id and u.get("device_id") == device_id)))

    def count_month(self, user_id: str | None, device_id: str | None, kind: str) -> int:
        m = date.today().isoformat()[:7]
        return sum(1 for u in self.usage if u["day"][:7] == m and u["kind"] == kind and
                   ((user_id and u.get("user_id") == user_id) or (not user_id and u.get("device_id") == device_id)))

    def spend_this_month(self) -> float:
        m = date.today().isoformat()[:7]
        return sum(u["cost_usd"] for u in self.usage if u["day"][:7] == m)

    def record_usage(self, row: dict) -> None:
        self.usage.append({"day": date.today().isoformat(), **row})

    def save_messages(self, user_id: str, rows: list[dict]) -> None:
        self.messages.extend({"user_id": user_id, **r} for r in rows)

    def get_subscription(self, user_id: str) -> dict | None:
        return self.subs.get(user_id)

    def upsert_subscription(self, row: dict) -> None:
        self.subs[row["user_id"]] = {**self.subs.get(row["user_id"], {}), **row}

    def record_event(self, row: dict) -> bool:
        eid = row.get("event_id")
        if eid and eid in self.events:
            return False
        if eid:
            self.events.add(eid)
        return True

    def delete_user(self, user_id: str) -> None:
        self.deleted.append(user_id)
        self.subs.pop(user_id, None)
        self.usage = [u for u in self.usage if u.get("user_id") != user_id]
        self.messages = [m for m in self.messages if m["user_id"] != user_id]

    def log_error(self, message: str, context: dict | None = None) -> None:
        pass


class SupabaseStore:
    def __init__(self, url: str, service_key: str):
        self.url = url
        self.h = {"apikey": service_key, "Authorization": f"Bearer {service_key}", "Content-Type": "application/json"}
        self.http = httpx.Client(timeout=15.0)

    def _get(self, path: str, params: dict) -> list[dict]:
        r = self.http.get(f"{self.url}/rest/v1/{path}", headers=self.h, params=params)
        r.raise_for_status()
        return r.json()

    def _post(self, path: str, body, prefer: str = "return=minimal") -> httpx.Response:
        r = self.http.post(f"{self.url}/rest/v1/{path}", headers={**self.h, "Prefer": prefer}, json=body)
        return r

    def _count(self, params: dict) -> int:
        r = self.http.get(f"{self.url}/rest/v1/ai_usage", headers={**self.h, "Prefer": "count=exact", "Range": "0-0"}, params={"select": "id", **params})
        r.raise_for_status()
        return int(r.headers.get("content-range", "*/0").split("/")[-1] or 0)

    def _who(self, user_id, device_id) -> dict:
        return {"user_id": f"eq.{user_id}"} if user_id else {"device_id": f"eq.{device_id}"}

    def count_today(self, user_id, device_id, kind="chat") -> int:
        return self._count({**self._who(user_id, device_id), "day": f"eq.{date.today().isoformat()}", "kind": f"eq.{kind}", "cached": "eq.false"})

    def count_month(self, user_id, device_id, kind) -> int:
        first = date.today().replace(day=1).isoformat()
        return self._count({**self._who(user_id, device_id), "day": f"gte.{first}", "kind": f"eq.{kind}"})

    def spend_this_month(self) -> float:
        first = date.today().replace(day=1).isoformat()
        rows = self._get("admin_ai_usage_daily", {"select": "cost_usd", "day": f"gte.{first}"})
        return float(sum(float(r["cost_usd"] or 0) for r in rows))

    def record_usage(self, row: dict) -> None:
        self._post("ai_usage", row)

    def save_messages(self, user_id: str, rows: list[dict]) -> None:
        conv = self._get("ai_conversations", {"select": "id", "user_id": f"eq.{user_id}", "order": "created_at.desc", "limit": "1"})
        if conv:
            cid = conv[0]["id"]
        else:
            r = self._post("ai_conversations", {"user_id": user_id}, prefer="return=representation")
            r.raise_for_status()
            cid = r.json()[0]["id"]
        self._post("ai_messages", [{"conversation_id": cid, "user_id": user_id, **m} for m in rows])

    def get_subscription(self, user_id: str) -> dict | None:
        rows = self._get("subscriptions", {"select": "*", "user_id": f"eq.{user_id}"})
        return rows[0] if rows else None

    def upsert_subscription(self, row: dict) -> None:
        r = self.http.post(f"{self.url}/rest/v1/subscriptions", headers={**self.h, "Prefer": "resolution=merge-duplicates,return=minimal"},
                           params={"on_conflict": "user_id"}, json={**row, "updated_at": datetime.now(timezone.utc).isoformat()})
        r.raise_for_status()

    def record_event(self, row: dict) -> bool:
        r = self._post("subscription_events", row)
        if r.status_code == 409:  # duplicate event_id → webhook retry, already processed
            return False
        r.raise_for_status()
        return True

    def delete_user(self, user_id: str) -> None:
        # 1) private progress photos in storage (not covered by the database cascade)
        r = self.http.post(f"{self.url}/storage/v1/object/list/progress-photos", headers=self.h, json={"prefix": user_id, "limit": 1000})
        if r.status_code == 200 and r.json():
            names = [f"{user_id}/{o['name']}" for o in r.json()]
            self.http.request("DELETE", f"{self.url}/storage/v1/object/progress-photos", headers=self.h, json={"prefixes": names}).raise_for_status()
        # 2) the auth user; every user table references auth.users with ON DELETE CASCADE
        self.http.delete(f"{self.url}/auth/v1/admin/users/{user_id}", headers=self.h).raise_for_status()

    def log_error(self, message: str, context: dict | None = None) -> None:
        try:
            self._post("error_logs", {"source": "server", "message": message[:500], "context": context or {}})
        except Exception:
            pass
