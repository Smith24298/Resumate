"""Environment-backed application settings.

Deployment-specific values (database/Redis URLs, JWT secret, LaTeX engine) come
from the environment or `.env`. Importing `settings` fails fast when a required
value is missing.

Production safety: when APP_ENV == "production", importing the settings fails
fast unless DEBUG is false, JWT_SECRET_KEY is strong (not the example
placeholder and at least 32 characters), and DATABASE_URL/REDIS_URL are
configured. Secret values are validated for strength but never logged.
"""

from __future__ import annotations

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_JWT_SECRET_PLACEHOLDER = "replace_with_at_least_32_random_characters"
_MIN_JWT_SECRET_LENGTH = 32


def validate_production_settings(settings: Settings) -> None:
    """Raise a clear error when production settings are unsafe.

    A no-op unless APP_ENV == "production", so development and test runs are
    unaffected. Secret values are validated for strength but never logged.
    """
    if settings.APP_ENV != "production":
        return

    problems: list[str] = []

    if settings.DEBUG is True:
        problems.append("DEBUG must not be true when APP_ENV=production")

    if not settings.JWT_SECRET_KEY or settings.JWT_SECRET_KEY == _JWT_SECRET_PLACEHOLDER or len(settings.JWT_SECRET_KEY) < _MIN_JWT_SECRET_LENGTH:
        problems.append(f"JWT_SECRET_KEY must be set to a strong value (at least {_MIN_JWT_SECRET_LENGTH} characters) when APP_ENV=production; the example placeholder is not allowed")

    if not settings.DATABASE_URL:
        problems.append("DATABASE_URL must be configured when APP_ENV=production")
    if not settings.REDIS_URL:
        problems.append("REDIS_URL must be configured when APP_ENV=production")

    if problems:
        raise ValueError("Invalid production configuration:\n- " + "\n- ".join(problems))


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Resumate"
    APP_ENV: str = "development"
    DEBUG: bool = True
    API_PREFIX: str = "/api/v1"
    DATABASE_URL: str
    REDIS_URL: str
    TEST_DATABASE_URL: str | None = None
    PROD_DATABASE_URL: str | None = None  # documented safety guard: prod migrations/tests only, never connects by default
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    JWT_ISSUER: str = "resumate"
    JWT_AUDIENCE: str = "resumate-api"
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    LATEX_ENGINE: str = "pdflatex"
    LATEX_COMPILE_TIMEOUT_SECONDS: int = 20
    LATEX_USE_DOCKER: bool = False
    LATEX_DOCKER_IMAGE: str = "texlive/texlive:latest"
    LATEX_DOCKER_CPUS: str = "1.0"
    LATEX_DOCKER_MEMORY: str = "512m"
    LATEX_DOCKER_PIDS: str = "128"
    # Origin of the frontend (Vercel) when frontend and backend are on separate
    # hosts. Allows require_same_origin to accept credentialed API requests
    # proxied through the frontend domain. Unset when frontend and backend share
    # an origin (local dev, Docker Compose).
    FRONTEND_ORIGIN: str | None = None
    AFFINDA_BASE_URL: str = "http://localhost:8000"
    AFFINDA_TIMEOUT: float = 60.0
    RESUME_IMPORT_MAX_BYTES: int = 10 * 1024 * 1024
    RESUME_IMPORT_ALLOWED_EXTENSIONS: str = ".pdf,.docx"
    MAX_REQUEST_BODY_BYTES: int = 12 * 1024 * 1024

    # Rate limiting (Redis-backed when reachable, in-memory fallback otherwise).
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_AUTH_PER_MINUTE: int = 300

    # Automatic checkpoint versions (created from saved content changes).
    AUTO_VERSION_INTERVAL_SECONDS: int = 600

    @model_validator(mode="after")
    def _fail_fast_unsafe_production(self) -> Settings:
        validate_production_settings(self)
        return self


settings = Settings()
