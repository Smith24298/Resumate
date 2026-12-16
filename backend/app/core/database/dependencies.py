"""Request-scoped SQLAlchemy session dependency.

Each request gets one `Session` that is closed in `finally`. Services receive
that session explicitly instead of creating their own.
"""

from collections.abc import Generator

from sqlalchemy.orm import Session

from app.core.database.session import SessionLocal


def get_db() -> Generator[Session, None, None]:
    try:
        db = SessionLocal()
        yield db
    finally:
        db.close()
