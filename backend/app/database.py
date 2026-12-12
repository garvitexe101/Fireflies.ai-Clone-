"""SQLAlchemy database engine, session management, and SQLite pragma setup."""

import os
from collections.abc import Generator
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings

settings = get_settings()

IS_VERCEL = bool(os.environ.get("VERCEL"))
raw_url = os.environ.get("POSTGRES_URL") or os.environ.get("DATABASE_URL") or settings.database_url
if raw_url.startswith("postgres://"):
    raw_url = raw_url.replace("postgres://", "postgresql://", 1)

# Vercel serverless functions have a read-only bundle directory; use /tmp for SQLite there.
if IS_VERCEL and raw_url == "sqlite:///./fireflies_clone.db":
    raw_url = "sqlite:////tmp/fireflies_clone.db"

SQLALCHEMY_DATABASE_URL = raw_url
IS_SQLITE = SQLALCHEMY_DATABASE_URL.startswith("sqlite")
connect_args = {"check_same_thread": False} if IS_SQLITE else {}
engine_kwargs = {"connect_args": connect_args} if IS_SQLITE else {"connect_args": connect_args, "pool_pre_ping": True}
engine = create_engine(SQLALCHEMY_DATABASE_URL, **engine_kwargs)


if IS_SQLITE:
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragmas(dbapi_connection, _connection_record) -> None:
        """Enable foreign key enforcement and local WAL mode on SQLite connections."""
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        if not IS_VERCEL:
            cursor.execute("PRAGMA journal_mode=WAL")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base declarative class for all ORM models."""


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request and close it cleanly."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
