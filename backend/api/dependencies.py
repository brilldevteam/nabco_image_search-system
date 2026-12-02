"""FastAPI authentication and authorization dependencies."""

from collections.abc import Callable

from core.auth import load_user_for_session
from core.config import settings
from db.database import get_session
from db.models import User
from fastapi import Cookie, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession


async def get_current_user(
    session_token: str | None = Cookie(
        default=None,
        alias=settings.SESSION_COOKIE_NAME,
    ),
    session: AsyncSession = Depends(get_session),
) -> User:
    """Return the authenticated user or reject the request."""
    if not session_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )

    user = await load_user_for_session(session, session_token)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session is invalid or expired",
        )
    return user


def require_permission(permission_code: str) -> Callable:
    """Create a dependency that enforces a granular permission."""

    async def dependency(
        current_user: User = Depends(get_current_user),
    ) -> User:
        if current_user.must_change_password:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Password change required",
            )
        if permission_code not in current_user.permission_codes:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action",
            )
        return current_user

    return dependency


def _deny_missing_permission(user: User, permission_code: str) -> None:
    if user.must_change_password:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Password change required",
        )
    if permission_code not in user.permission_codes:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to perform this action",
        )


async def require_catalog_access(
    request: Request,
    current_user: User = Depends(get_current_user),
) -> User:
    """Apply read, search, or management permission to catalog routes."""
    if "/search" in request.url.path:
        permission = "catalog.search"
    elif request.method == "GET":
        permission = "catalog.view"
    else:
        permission = "catalog.manage"
    _deny_missing_permission(current_user, permission)
    return current_user


async def require_inventory_access(
    request: Request,
    current_user: User = Depends(get_current_user),
) -> User:
    """Apply read, report, inventory, or purchasing permissions by operation."""
    path = request.url.path
    if request.method == "GET":
        permission = (
            "reports.view" if "/reports/" in path or "/analytics/" in path else "inventory.view"
        )
    elif "/purchase-orders" in path:
        permission = "purchasing.manage"
    else:
        permission = "inventory.manage"
    _deny_missing_permission(current_user, permission)
    return current_user
