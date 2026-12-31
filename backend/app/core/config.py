"""Environment-backed application settings.

Deployment-specific values (database/Redis URLs, JWT secret, LaTeX engine) come
from the environment or `.env`. Importing `settings` fails fast when a required
value is missing.
"""

from pydantic_settings import BaseSettings, SettingsConfigDict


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
    PROD_DATABASE_URL: str | None = None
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
    AFFINDA_BASE_URL: str = "http://localhost:8000"
    AFFINDA_TIMEOUT: float = 60.0
    RESUME_IMPORT_MAX_BYTES: int = 10 * 1024 * 1024
    RESUME_IMPORT_ALLOWED_EXTENSIONS: str = ".pdf,.docx"
    MAX_REQUEST_BODY_BYTES: int = 12 * 1024 * 1024

    # Provider-independent LLM configuration. `auto` uses Groq when an API key
    # is configured and otherwise uses the offline deterministic fallback.
    LLM_PROVIDER: str = "auto"
    GROQ_API_KEY: str | None = None
    GROQ_MODEL: str = "openai/gpt-oss-20b"
    GROQ_BASE_URL: str = "https://api.groq.com/openai/v1"
    LLM_TIMEOUT_SECONDS: float = 40.0
    LLM_MAX_TOKENS: int = 4096
    GROQ_INPUT_COST_PER_MILLION: float = 0.075
    GROQ_OUTPUT_COST_PER_MILLION: float = 0.30

    # Rate limiting (Redis-backed when reachable, in-memory fallback otherwise).
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_AUTH_PER_MINUTE: int = 300

    # Automatic checkpoint versions (created from saved content changes).
    AUTO_VERSION_INTERVAL_SECONDS: int = 600


settings = Settings()
