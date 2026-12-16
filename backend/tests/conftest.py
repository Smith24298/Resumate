import pytest
from backend.app.core.database.dependencies import get_db
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

from app.core.config import settings
from app.main import app


def _database_target(url: str) -> tuple[str | None, int, str | None]:
    parsed_url = make_url(url)
    host = parsed_url.host
    if host in {"localhost", "127.0.0.1", "::1"}:
        host = "localhost"
    return host, parsed_url.port or 5432, parsed_url.database


@pytest.fixture(scope="session")
def test_engine():
    if not settings.TEST_DATABASE_URL:
        pytest.fail("TEST_DATABASE_URL is not configured")

    test_target = _database_target(settings.TEST_DATABASE_URL)
    protected_urls = {
        "DATABASE_URL": settings.DATABASE_URL,
        "PROD_DATABASE_URL": settings.PROD_DATABASE_URL,
    }
    for name, url in protected_urls.items():
        if url and test_target == _database_target(url):
            pytest.fail(f"TEST_DATABASE_URL must not target {name}")

    engine = create_engine(
        settings.TEST_DATABASE_URL,
        pool_pre_ping=True,
    )

    yield engine

    engine.dispose()


@pytest.fixture
def db_session(test_engine):
    connection = test_engine.connect()
    transaction = connection.begin()

    session = Session(
        bind=connection,
        join_transaction_mode="create_savepoint",
    )

    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()


@pytest.fixture
def client(db_session):
    previous_overrides = app.dependency_overrides.copy()

    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db

    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)
