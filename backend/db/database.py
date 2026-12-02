"""Async PostgreSQL connection and session management."""

from collections.abc import AsyncGenerator

from core.config import settings
from db.models import Base
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)


def _async_database_url(database_url: str) -> str:
    """Normalize a PostgreSQL URL for SQLAlchemy's asyncpg driver."""
    if database_url.startswith("postgresql://"):
        return database_url.replace("postgresql://", "postgresql+asyncpg://", 1)
    if database_url.startswith("postgres://"):
        return database_url.replace("postgres://", "postgresql+asyncpg://", 1)
    return database_url


engine = create_async_engine(
    _async_database_url(settings.DATABASE_URL),
    echo=settings.NABCO_DEBUG,
    pool_pre_ping=True,
    connect_args={"timeout": 10},
)

async_session = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """Provide a database session for request dependencies."""
    async with async_session() as session:
        yield session


async def init_db() -> None:
    """Create missing tables for the current database."""
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    from core.auth import seed_roles_and_permissions

    async with async_session() as session:
        await seed_roles_and_permissions(session)


async def close_db() -> None:
    """Dispose of the database connection pool."""
    await engine.dispose()
