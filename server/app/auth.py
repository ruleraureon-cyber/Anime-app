"""Identifies the caller: a Supabase user (verified access token) or an anonymous device-only account."""
from dataclasses import dataclass
from functools import lru_cache

import jwt
from fastapi import Header, HTTPException

from .config import get_settings


@dataclass
class Caller:
    user_id: str | None
    device_id: str | None

    @property
    def key(self) -> str:
        return f"u:{self.user_id}" if self.user_id else f"d:{self.device_id}"


@lru_cache
def _jwks(url: str):
    return jwt.PyJWKClient(f"{url}/auth/v1/.well-known/jwks.json", cache_keys=True)


def verify_token(token: str) -> str:
    s = get_settings()
    try:
        if s.supabase_jwt_secret:
            claims = jwt.decode(token, s.supabase_jwt_secret, algorithms=["HS256"], audience="authenticated")
        elif s.supabase_url:
            key = _jwks(s.supabase_url).get_signing_key_from_jwt(token).key
            claims = jwt.decode(token, key, algorithms=["RS256", "ES256"], audience="authenticated")
        else:
            raise HTTPException(503, "Accounts are not configured on this server.")
    except jwt.PyJWTError:
        raise HTTPException(401, "Your session has expired. Please sign in again.")
    sub = claims.get("sub")
    if not sub:
        raise HTTPException(401, "Invalid session.")
    return sub


def caller(authorization: str | None = Header(default=None), x_device_id: str | None = Header(default=None)) -> Caller:
    if authorization and authorization.lower().startswith("bearer "):
        return Caller(verify_token(authorization[7:].strip()), None)
    if x_device_id and 8 <= len(x_device_id) <= 80 and x_device_id.replace("-", "").isalnum():
        return Caller(None, x_device_id)
    raise HTTPException(401, "Sign in required.")


def user(authorization: str | None = Header(default=None)) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Sign in required.")
    return verify_token(authorization[7:].strip())
