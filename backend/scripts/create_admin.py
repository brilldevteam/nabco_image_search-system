"""Interactively create the first NABCO Super Admin."""

import asyncio
import getpass
import os
from uuid import uuid4

from core.auth import hash_password
from db.database import async_session, close_db, init_db
from db.models import Role, User
from sqlalchemy import select
from sqlalchemy.orm import selectinload


async def create_admin() -> None:
    await init_db()

    full_name = os.environ.get("NABCO_ADMIN_NAME", "").strip() or input("Full name: ").strip()
    email = (
        os.environ.get("NABCO_ADMIN_EMAIL", "").strip().lower() or input("Email: ").strip().lower()
    )
    password = os.environ.pop("NABCO_ADMIN_PASSWORD", "") or getpass.getpass(
        "Password (minimum 12 characters): "
    )
    confirmation = os.environ.pop("NABCO_ADMIN_PASSWORD_CONFIRM", "") or getpass.getpass(
        "Confirm password: "
    )

    if len(full_name) < 2:
        raise ValueError("Full name must contain at least 2 characters.")
    if "@" not in email:
        raise ValueError("Enter a valid email address.")
    if len(password) < 12:
        raise ValueError("Password must contain at least 12 characters.")
    if password != confirmation:
        raise ValueError("Passwords do not match.")

    async with async_session() as session:
        existing = await session.scalar(select(User).where(User.email == email))
        if existing:
            raise ValueError("A user with this email already exists.")

        role = await session.scalar(
            select(Role).where(Role.code == "super_admin").options(selectinload(Role.permissions))
        )
        if role is None:
            raise RuntimeError("The Super Admin role was not initialized.")

        user = User(
            id=str(uuid4()),
            email=email,
            full_name=full_name,
            password_hash=hash_password(password),
            is_active=True,
            must_change_password=False,
            roles=[role],
        )
        session.add(user)
        await session.commit()

    print(f"Super Admin created for {email}.")


async def main() -> None:
    try:
        await create_admin()
    finally:
        await close_db()


if __name__ == "__main__":
    asyncio.run(main())
