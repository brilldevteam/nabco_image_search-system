"""Authentication, authorization, and role bootstrap services."""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from core.config import settings
from db.models import AuditLog, Permission, Role, User, UserSession
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

password_hasher = PasswordHasher()

PERMISSIONS = {
    "catalog.view": "View product catalog",
    "catalog.manage": "Create, update, and delete catalog products",
    "catalog.search": "Use visual product search",
    "inventory.view": "View inventory and warehouse information",
    "inventory.manage": "Post and manage inventory transactions",
    "purchasing.manage": "Create and manage purchase orders",
    "reports.view": "View operational and valuation reports",
    "users.manage": "Create users and assign roles",
}

ROLE_DEFINITIONS = {
    "super_admin": {
        "name": "Super Admin",
        "description": "Full system administration access.",
        "permissions": list(PERMISSIONS),
    },
    "inventory_manager": {
        "name": "Inventory Manager",
        "description": "Manages inventory, purchasing, and reports.",
        "permissions": [
            "catalog.view",
            "catalog.search",
            "inventory.view",
            "inventory.manage",
            "purchasing.manage",
            "reports.view",
        ],
    },
    "warehouse_operator": {
        "name": "Warehouse Operator",
        "description": "Runs daily warehouse inventory operations.",
        "permissions": [
            "catalog.view",
            "catalog.search",
            "inventory.view",
            "inventory.manage",
        ],
    },
    "catalog_manager": {
        "name": "Catalog Manager",
        "description": "Maintains product images and catalog information.",
        "permissions": [
            "catalog.view",
            "catalog.manage",
            "catalog.search",
        ],
    },
    "management_viewer": {
        "name": "Management Viewer",
        "description": "Read-only operational and management visibility.",
        "permissions": [
            "catalog.view",
            "catalog.search",
            "inventory.view",
            "reports.view",
        ],
    },
}


def utc_now() -> datetime:
    """Return a timezone-normalized UTC value for PostgreSQL."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def hash_password(password: str) -> str:
    """Hash a password using Argon2id."""
    return password_hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    """Verify a password without exposing hash parsing errors."""
    try:
        return password_hasher.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def hash_session_token(token: str) -> str:
    """Hash a session token before database storage."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def record_audit(
    session: AsyncSession,
    actor: User,
    action: str,
    target_type: str,
    target_id: str | None = None,
    details: dict | None = None,
) -> None:
    """Stage an audit record in the caller's current transaction."""
    session.add(
        AuditLog(
            actor_user_id=actor.id,
            actor_name=actor.full_name,
            action=action,
            target_type=target_type,
            target_id=target_id,
            details=details or {},
        )
    )


async def seed_roles_and_permissions(session: AsyncSession) -> None:
    """Create or update the system role and permission definitions."""
    existing_permissions = {
        item.code: item for item in (await session.execute(select(Permission))).scalars()
    }

    for code, name in PERMISSIONS.items():
        if code not in existing_permissions:
            permission = Permission(code=code, name=name)
            session.add(permission)
            existing_permissions[code] = permission

    await session.flush()

    existing_roles = {
        item.code: item
        for item in (
            await session.execute(select(Role).options(selectinload(Role.permissions)))
        ).scalars()
    }

    for code, definition in ROLE_DEFINITIONS.items():
        role = existing_roles.get(code)
        if role is None:
            role = Role(
                code=code,
                name=definition["name"],
                description=definition["description"],
                is_system=True,
            )
            session.add(role)
            existing_roles[code] = role
        else:
            role.name = definition["name"]
            role.description = definition["description"]

        role.permissions = [
            existing_permissions[permission_code] for permission_code in definition["permissions"]
        ]

    await session.commit()


async def create_session(
    session: AsyncSession,
    user: User,
) -> tuple[str, UserSession]:
    """Create a revocable server-side session and return its raw token once."""
    token = secrets.token_urlsafe(48)
    user_session = UserSession(
        id=str(uuid4()),
        user_id=user.id,
        token_hash=hash_session_token(token),
        expires_at=utc_now() + timedelta(hours=settings.SESSION_LIFETIME_HOURS),
    )
    session.add(user_session)
    await session.commit()
    return token, user_session


async def revoke_session(session: AsyncSession, token: str) -> None:
    """Delete the session associated with a raw cookie token."""
    await session.execute(
        delete(UserSession).where(UserSession.token_hash == hash_session_token(token))
    )
    await session.commit()


async def load_user_for_session(
    session: AsyncSession,
    token: str,
) -> User | None:
    """Resolve a non-expired session to an active user."""
    token_hash = hash_session_token(token)
    result = await session.execute(
        select(UserSession)
        .where(
            UserSession.token_hash == token_hash,
            UserSession.expires_at > utc_now(),
        )
        .options(
            selectinload(UserSession.user).selectinload(User.roles).selectinload(Role.permissions)
        )
    )
    user_session = result.scalar_one_or_none()
    if user_session is None or not user_session.user.is_active:
        return None

    user_session.last_seen_at = utc_now()
    await session.commit()
    return user_session.user
