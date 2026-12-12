"""FastAPI application entry point with lifespan schema creation and database seeding."""

import threading
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import IntegrityError

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import action_items, auth, meetings, segments, tags, workspace
from app.services.auth_service import get_current_user
from app.services.seed_data import seed_database_if_empty

settings = get_settings()
_init_lock = threading.Lock()
_db_initialized = False


def ensure_database_initialized() -> None:
    """Create database tables and seed realistic demo data once per process."""
    global _db_initialized
    if _db_initialized:
        return
    with _init_lock:
        if _db_initialized:
            return
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        try:
            seed_database_if_empty(db)
        except IntegrityError:
            db.rollback()
        finally:
            db.close()
        _db_initialized = True


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize schema and seed realistic sample meetings + demo user on startup."""
    ensure_database_initialized()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
)


@app.middleware("http")
async def bootstrap_db_middleware(request: Request, call_next):
    """Guarantee SQLite initialization on serverless cold starts where lifespan may defer."""
    ensure_database_initialized()
    return await call_next(request)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

auth_required = [Depends(get_current_user)]

app.include_router(auth.router)
app.include_router(meetings.router, dependencies=auth_required)
app.include_router(segments.router, dependencies=auth_required)
app.include_router(action_items.router, dependencies=auth_required)
app.include_router(tags.router, dependencies=auth_required)
app.include_router(workspace.router, dependencies=auth_required)


@app.get("/api/health", tags=["health"])
def health_check() -> dict[str, str]:
    """Simple health probe."""
    return {"status": "ok", "service": settings.app_name}
