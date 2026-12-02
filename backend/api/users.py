"""User and role administration endpoints."""

from uuid import uuid4

from api.dependencies import require_permission
from core.auth import hash_password, record_audit
from db.database import get_session
from db.models import AuditLog, Role, User, UserSession
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

router = APIRouter(prefix="/api/v1/users", tags=["user administration"])
manage_users = require_permission("users.manage")


class CreateUserRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    full_name: str = Field(min_length=2, max_length=150)
    temporary_password: str = Field(min_length=12, max_length=256)
    role_codes: list[str] = Field(min_length=1)


class UserStatusRequest(BaseModel):
    is_active: bool


class UserRolesRequest(BaseModel):
    role_codes: list[str] = Field(min_length=1)


class ResetPasswordRequest(BaseModel):
    temporary_password: str = Field(min_length=12, max_length=256)


@router.get("")
async def list_users(
    _: User = Depends(manage_users),
    session: AsyncSession = Depends(get_session),
):
    """List employees and their assigned roles."""
    result = await session.execute(
        select(User)
        .options(selectinload(User.roles).selectinload(Role.permissions))
        .order_by(User.full_name)
    )
    return {"users": [user.to_public_dict() for user in result.scalars()]}


@router.get("/roles")
async def list_roles(
    _: User = Depends(manage_users),
    session: AsyncSession = Depends(get_session),
):
    """List assignable system roles."""
    result = await session.execute(
        select(Role).options(selectinload(Role.permissions)).order_by(Role.name)
    )
    return {
        "roles": [
            {
                "code": role.code,
                "name": role.name,
                "description": role.description,
                "permissions": sorted(permission.code for permission in role.permissions),
            }
            for role in result.scalars()
        ]
    }


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_user(
    data: CreateUserRequest,
    current_user: User = Depends(manage_users),
    session: AsyncSession = Depends(get_session),
):
    """Create an employee with a temporary password and assigned roles."""
    email = data.email.strip().lower()
    existing = await session.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists",
        )

    roles = list(
        (
            await session.execute(
                select(Role)
                .where(Role.code.in_(data.role_codes))
                .options(selectinload(Role.permissions))
            )
        ).scalars()
    )
    if len(roles) != len(set(data.role_codes)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more role codes are invalid",
        )

    user = User(
        id=str(uuid4()),
        email=email,
        full_name=data.full_name.strip(),
        password_hash=hash_password(data.temporary_password),
        must_change_password=True,
        roles=roles,
    )
    session.add(user)
    record_audit(
        session,
        current_user,
        "user.created",
        "user",
        user.id,
        {"email": user.email, "roles": sorted(data.role_codes)},
    )
    await session.commit()
    await session.refresh(user, attribute_names=["roles"])
    return {"user": user.to_public_dict()}


@router.put("/{user_id}/status")
async def update_user_status(
    user_id: str,
    data: UserStatusRequest,
    current_user: User = Depends(manage_users),
    session: AsyncSession = Depends(get_session),
):
    """Activate or deactivate an employee account."""
    if user_id == current_user.id and not data.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot deactivate your own account",
        )

    user = await session.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )
    user.is_active = data.is_active
    if not data.is_active:
        await session.execute(delete(UserSession).where(UserSession.user_id == user.id))
    record_audit(
        session,
        current_user,
        "user.activated" if data.is_active else "user.deactivated",
        "user",
        user.id,
        {"email": user.email},
    )
    await session.commit()
    return {"status": "success"}


@router.put("/{user_id}/roles")
async def update_user_roles(
    user_id: str,
    data: UserRolesRequest,
    current_user: User = Depends(manage_users),
    session: AsyncSession = Depends(get_session),
):
    """Replace an employee's role assignments."""
    user = await session.scalar(
        select(User).where(User.id == user_id).options(selectinload(User.roles))
    )
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    roles = list((await session.scalars(select(Role).where(Role.code.in_(data.role_codes)))).all())
    if len(roles) != len(set(data.role_codes)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="One or more role codes are invalid",
        )
    if user.id == current_user.id and "super_admin" not in data.role_codes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot remove your own Super Admin role",
        )

    user.roles = roles
    record_audit(
        session,
        current_user,
        "user.roles_updated",
        "user",
        user.id,
        {"email": user.email, "roles": sorted(data.role_codes)},
    )
    await session.commit()
    return {"user": user.to_public_dict()}


@router.post("/{user_id}/reset-password")
async def reset_user_password(
    user_id: str,
    data: ResetPasswordRequest,
    current_user: User = Depends(manage_users),
    session: AsyncSession = Depends(get_session),
):
    """Set a temporary password and invalidate the employee's sessions."""
    user = await session.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.password_hash = hash_password(data.temporary_password)
    user.must_change_password = True
    await session.execute(delete(UserSession).where(UserSession.user_id == user.id))
    record_audit(
        session,
        current_user,
        "user.password_reset",
        "user",
        user.id,
        {"email": user.email},
    )
    await session.commit()
    return {"status": "success"}


@router.get("/audit")
async def list_audit_logs(
    limit: int = 30,
    _: User = Depends(manage_users),
    session: AsyncSession = Depends(get_session),
):
    """Return recent security and employee-administration activity."""
    safe_limit = min(max(limit, 1), 100)
    logs = (
        await session.scalars(
            select(AuditLog).order_by(AuditLog.created_at.desc()).limit(safe_limit)
        )
    ).all()
    return {"logs": [log.to_dict() for log in logs]}
