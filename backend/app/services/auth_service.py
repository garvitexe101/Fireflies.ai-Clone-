"""PBKDF2 password hashing and Edge-compatible HMAC-SHA256 session token service."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Any

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import User


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + padding)


def hash_password(password: str) -> str:
    """Hash a password with PBKDF2-HMAC-SHA256 and a 16-byte random salt."""
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return f"{salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time verification against a stored salt$hash string."""
    try:
        salt_hex, hash_hex = stored_hash.split("$", 1)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(hash_hex)
    except ValueError:
        return False
    candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return hmac.compare_digest(candidate, expected)


def create_session_token(user: User) -> str:
    """Create a JWT-compatible HMAC-SHA256 token verifiable by Python & Next.js Edge WebCrypto."""
    settings = get_settings()
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    now = int(time.time())
    payload_dict: dict[str, Any] = {
        "sub": str(user.id),
        "email": user.email,
        "name": user.name,
        "role": user.role,
        "onboarded": bool(user.onboarding_completed),
        "iat": now,
        "exp": now + settings.session_max_age_seconds,
    }
    payload = _b64url_encode(json.dumps(payload_dict, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header}.{payload}".encode("utf-8")
    sig = hmac.new(settings.auth_secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def verify_session_token(token: str) -> dict[str, Any] | None:
    """Verify HMAC-SHA256 signature and expiration; return decoded payload or None."""
    settings = get_settings()
    parts = token.split(".")
    if len(parts) != 3:
        return None
    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("utf-8")
    expected_sig = hmac.new(
        settings.auth_secret.encode("utf-8"), signing_input, hashlib.sha256
    ).digest()
    try:
        actual_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(actual_sig, expected_sig):
            return None
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception:
        return None

    if int(payload.get("exp", 0)) <= int(time.time()):
        return None
    return payload


def extract_token_from_request(request: Request) -> str | None:
    """Extract session token from HTTPOnly cookie or Authorization Bearer header."""
    settings = get_settings()
    cookie_token = request.cookies.get(settings.session_cookie_name)
    if cookie_token:
        return cookie_token
    auth_header = request.headers.get("Authorization", "")
    if auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()
    return None


def _hydrate_vercel_ephemeral_user(db: Session, payload: dict[str, Any]) -> User | None:
    """Reconcile a valid signed session across ephemeral Vercel /tmp SQLite containers."""
    if not os.environ.get("VERCEL"):
        return None
    email = str(payload.get("email") or "").strip().lower()
    if not email:
        return None
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        existing.onboarding_completed = bool(payload.get("onboarded", existing.onboarding_completed))
        if payload.get("role"):
            existing.role = str(payload["role"])
        db.commit()
        db.refresh(existing)
        return existing

    name = str(payload.get("name") or email.split("@")[0].replace(".", " ").title()).strip()
    role = str(payload.get("role") or "Product Manager").strip()
    user = User(
        name=name,
        email=email,
        password_hash=hash_password(secrets.token_hex(16)),
        role=role,
        avatar_color="#6938EF",
        auth_provider="email",
        onboarding_completed=bool(payload.get("onboarded", False)),
        api_key=f"ff_live_{secrets.token_hex(12)}",
    )
    try:
        db.add(user)
        db.commit()
        db.refresh(user)
        return user
    except IntegrityError:
        db.rollback()
        return db.scalar(select(User).where(User.email == email))


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    """FastAPI dependency enforcing an authenticated session."""
    token = extract_token_from_request(request)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    payload = verify_session_token(token)
    if not payload or not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session.",
        )
    email = str(payload.get("email") or "").strip().lower()
    user = (
        db.scalar(select(User).where(User.email == email))
        if email
        else db.get(User, int(payload["sub"]))
    )
    if user and os.environ.get("VERCEL") and payload.get("onboarded") and not user.onboarding_completed:
        user.onboarding_completed = True
        if payload.get("role"):
            user.role = str(payload["role"])
        db.commit()
        db.refresh(user)
    if not user:
        user = _hydrate_vercel_ephemeral_user(db, payload)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User session no longer exists.",
        )
    return user
