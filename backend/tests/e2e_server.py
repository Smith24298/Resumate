"""Isolated FastAPI server used by the Playwright browser tests.

This launcher is intentionally destructive: it resets its SQLite database on
startup. The Playwright config always supplies an E2E-owned SQLite URL, and the
guards below refuse to run against PostgreSQL or a production environment.
"""

import uvicorn
from sqlalchemy.engine import make_url

import app.modules.auth.models  # noqa: F401
import app.modules.resumes.models  # noqa: F401
import app.modules.templates.models  # noqa: F401
import app.modules.users.models  # noqa: F401
from app.core.config import settings
from app.database.base import Base
from app.database.session import SessionLocal, engine
from app.modules.templates.services import seed_default_templates


def main() -> None:
    url = make_url(settings.DATABASE_URL)
    if url.get_backend_name() != "sqlite":
        raise RuntimeError("The Playwright server requires a SQLite DATABASE_URL")

    if settings.APP_ENV.lower() in {"prod", "production"}:
        raise RuntimeError("The Playwright server cannot run in production")

    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        seed_default_templates(db)

    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=8011,
        log_level="warning",
    )


if __name__ == "__main__":
    main()
