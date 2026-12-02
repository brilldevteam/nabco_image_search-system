"""Create application tables and seed built-in roles and permissions."""

import asyncio

from db.database import close_db, init_db


async def main() -> None:
    await init_db()
    await close_db()
    print("Database tables, roles, and permissions are ready.")


if __name__ == "__main__":
    asyncio.run(main())
