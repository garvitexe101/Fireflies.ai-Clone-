"""Authentication, demo/SSO login, onboarding, and user preferences."""

from __future__ import annotations

import os
import secrets
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import User
from app.schemas import (
    AuthResponse,
    LoginRequest,
    OAuthDemoRequest,
    OnboardingRequest,
    RegisterRequest,
    UserPreferencesUpdate,
    UserRead,
)
from app.services.auth_service import (
    create_session_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _is_secure_cookie() -> bool:
    return bool(os.environ.get("VERCEL"))


def _set_session_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.session_cookie_name,
        value=token,
        max_age=settings.session_max_age_seconds,
        httponly=True,
        samesite="lax",
        secure=_is_secure_cookie(),
        path="/",
    )


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Authenticate an existing user with email and password."""
    email_clean = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email_clean))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_session_token(user)
    _set_session_cookie(response, token)
    return AuthResponse(user=UserRead.model_validate(user), token=token)


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Create a new workspace account (starts with onboarding_completed=False)."""
    email_clean = payload.email.strip().lower()
    existing = db.scalar(select(User).where(User.email == email_clean))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        name=payload.name.strip(),
        email=email_clean,
        password_hash=hash_password(payload.password),
        role="Product Manager",
        avatar_color="#6938EF",
        auth_provider="email",
        onboarding_completed=False,
        api_key=f"ff_live_{secrets.token_hex(12)}",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_session_token(user)
    _set_session_cookie(response, token)
    return AuthResponse(user=UserRead.model_validate(user), token=token)


@router.post("/oauth-demo", response_model=AuthResponse)
def oauth_or_sso_demo(
    payload: OAuthDemoRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Handle Google/Microsoft/Apple/SSO login buttons for the Fireflies replica."""
    email_clean = (payload.email or "alex@arcfront.dev").strip().lower()
    user = db.scalar(select(User).where(User.email == email_clean))
    if not user:
        display_name = (
            payload.name.strip()
            if payload.name
            else email_clean.split("@")[0].replace(".", " ").title()
        )
        user = User(
            name=display_name,
            email=email_clean,
            password_hash=hash_password("oauth-session-placeholder"),
            role="Product Manager",
            avatar_color="#6938EF",
            auth_provider=payload.provider,
            onboarding_completed=False,
            api_key=f"ff_live_{secrets.token_hex(12)}",
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    token = create_session_token(user)
    _set_session_cookie(response, token)
    return AuthResponse(user=UserRead.model_validate(user), token=token)


@router.post("/onboarding", response_model=AuthResponse)
def complete_onboarding(
    payload: OnboardingRequest,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AuthResponse:
    """Save Fireflies post-login onboarding (role, tools, auto-join, language) & refresh cookie."""
    current_user.role = payload.role.strip()
    current_user.job_title = payload.job_title.strip() if payload.job_title else payload.role.strip()
    current_user.tools_used = payload.tools_used
    current_user.auto_join_rule = payload.auto_join_rule
    current_user.recap_recipients = payload.recap_recipients
    current_user.meeting_language = payload.meeting_language
    current_user.referral_source = payload.referral_source
    current_user.onboarding_completed = True

    db.commit()
    db.refresh(current_user)

    token = create_session_token(current_user)
    _set_session_cookie(response, token)
    return AuthResponse(user=UserRead.model_validate(current_user), token=token)


@router.patch("/preferences", response_model=UserRead)
def update_preferences(
    payload: UserPreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserRead:
    """Update personal Fireflies Settings (vocabulary, bot name, language, API key)."""
    if payload.name is not None and payload.name.strip():
        current_user.name = payload.name.strip()
    if payload.role is not None and payload.role.strip():
        current_user.role = payload.role.strip()
    if payload.meeting_language is not None:
        current_user.meeting_language = payload.meeting_language
    if payload.auto_join_rule is not None:
        current_user.auto_join_rule = payload.auto_join_rule
    if payload.recap_recipients is not None:
        current_user.recap_recipients = payload.recap_recipients
    if payload.notetaker_name is not None and payload.notetaker_name.strip():
        current_user.notetaker_name = payload.notetaker_name.strip()
    if payload.custom_vocabulary is not None:
        current_user.custom_vocabulary = payload.custom_vocabulary
    if payload.regenerate_api_key:
        current_user.api_key = f"ff_live_{secrets.token_hex(12)}"

    db.commit()
    db.refresh(current_user)
    return UserRead.model_validate(current_user)


@router.post("/logout")
def logout(response: Response) -> dict[str, str]:
    """Clear the session cookie."""
    settings = get_settings()
    response.delete_cookie(
        key=settings.session_cookie_name,
        path="/",
        httponly=True,
        samesite="lax",
        secure=_is_secure_cookie(),
    )
    return {"status": "logged_out"}


@router.get("/me", response_model=UserRead)
def get_me(current_user: User = Depends(get_current_user)) -> UserRead:
    """Return the currently authenticated user's profile."""
    return UserRead.model_validate(current_user)
