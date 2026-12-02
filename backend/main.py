"""NABCO Image Search FastAPI application."""

from contextlib import asynccontextmanager

from api import (
    admin_router,
    auth_router,
    inventory_router,
    products_router,
    search_router,
    users_router,
)
from api.dependencies import (
    require_catalog_access,
    require_inventory_access,
)
from core.config import settings
from core.storage import initialize_storage
from db.database import close_db, init_db
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize and release application resources."""
    await init_db()
    await initialize_storage()
    yield
    await close_db()


app = FastAPI(
    title=settings.API_TITLE,
    version=settings.API_VERSION,
    lifespan=lifespan,
)

settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount(
    "/uploads",
    StaticFiles(directory=str(settings.UPLOAD_DIR)),
    name="uploads",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(users_router)
app.include_router(
    admin_router,
    dependencies=[Depends(require_catalog_access)],
)
app.include_router(
    products_router,
    dependencies=[Depends(require_catalog_access)],
)
app.include_router(
    search_router,
    dependencies=[Depends(require_catalog_access)],
)
app.include_router(
    inventory_router,
    dependencies=[Depends(require_inventory_access)],
)


@app.get("/health", tags=["system"])
async def health_check() -> dict[str, str]:
    """Return the process health state."""
    return {"status": "ok", "message": "FastAPI backend is running"}


@app.get("/api/v1/status", tags=["system"])
async def api_status() -> dict:
    """Return runtime and API discovery information."""
    return {
        "status": "operational",
        "version": settings.API_VERSION,
        "debug": settings.NABCO_DEBUG,
        "database": "PostgreSQL",
        "embedding_storage": "JSON",
        "file_storage": "Local filesystem",
        "docs": "/docs",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=8000,
        reload=settings.NABCO_DEBUG,
    )
