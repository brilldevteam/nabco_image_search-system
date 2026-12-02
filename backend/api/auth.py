"""Authentication endpoints."""

from datetime import timedelta

from api.dependencies import get_current_user
from core.auth import (
    create_session,
    hash_password,
    record_audit,
    revoke_session,
    utc_now,
    verify_password,
)
from core.config import settings
from db.database import get_session
from db.models import Role, User, UserSession
from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

router = APIRouter(prefix="/api/v1/auth", tags=["authentication"])


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=8, max_length=256)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=8, max_length=256)
    new_password: str = Field(min_length=12, max_length=256)


@router.post("/login")
async def login(
    data: LoginRequest,
    response: Response,
    session: AsyncSession = Depends(get_session),
):
    """Authenticate an active employee and issue a secure session cookie."""
    result = await session.execute(
        select(User)
        .where(User.email == data.email.strip().lower())
        .options(selectinload(User.roles).selectinload(Role.permissions))
    )
    user = result.scalar_one_or_none()
    if user is None or not user.is_active or not verify_password(user.password_hash, data.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    user.last_login_at = utc_now()
    token, _ = await create_session(session, user)
    await session.refresh(user, attribute_names=["last_login_at", "updated_at"])
    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=token,
        max_age=int(timedelta(hours=settings.SESSION_LIFETIME_HOURS).total_seconds()),
        httponly=True,
        secure=settings.SESSION_COOKIE_SECURE,
        samesite="lax",
        path="/",
    )
    return {"user": user.to_public_dict()}


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    response: Response,
    session_token: str | None = Cookie(
        default=None,
        alias=settings.SESSION_COOKIE_NAME,
    ),
    session: AsyncSession = Depends(get_session),
):
    """Revoke the current session and remove its cookie."""
    if session_token:
        await revoke_session(session, session_token)
    response.delete_cookie(
        settings.SESSION_COOKIE_NAME,
        path="/",
        secure=settings.SESSION_COOKIE_SECURE,
        httponly=True,
        samesite="lax",
    )


@router.get("/me")
async def current_user(user: User = Depends(get_current_user)):
    """Return the current employee and effective permissions."""
    return {"user": user.to_public_dict()}


@router.post("/change-password")
async def change_password(
    data: ChangePasswordRequest,
    response: Response,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
):
    """Change the signed-in employee's password and rotate all sessions."""
    if not verify_password(user.password_hash, data.current_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    if data.current_password == data.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must be different from the current password",
        )

    user.password_hash = hash_password(data.new_password)
    user.must_change_password = False
    await session.execute(delete(UserSession).where(UserSession.user_id == user.id))
    record_audit(session, user, "password.changed", "user", user.id)
    await session.commit()

    token, _ = await create_session(session, user)
    await session.refresh(user, attribute_names=["updated_at"])
    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=token,
        max_age=int(timedelta(hours=settings.SESSION_LIFETIME_HOURS).total_seconds()),
        httponly=True,
        secure=settings.SESSION_COOKIE_SECURE,
        samesite="lax",
        path="/",
    )
    return {"user": user.to_public_dict()}
