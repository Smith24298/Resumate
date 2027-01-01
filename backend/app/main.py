"""FastAPI application entry point.

`app.main:app` is the object uvicorn serves. This module only builds the app,
mounts the versioned API router, and exposes the unauthenticated `/health`
probe. There is no CORS middleware by design: the SPA and API share an origin,
and cookie-authenticated mutations enforce same-origin checks in the routers.
"""

import time
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.core.config import settings, validate_production_settings
from app.core.logging import get_http_logger, redact_path

logger = get_http_logger()

# Fail fast in production if settings are unsafe: DEBUG on, weak JWT secret,
# or missing DATABASE_URL/REDIS_URL. Secret values are never logged.
validate_production_settings(settings)

app = FastAPI(
    title=settings.APP_NAME,
    description="AI-powered resume builder and job application assistant",
    version="1.0.0",
    debug=settings.DEBUG,
)


def _apply_security_headers(response) -> None:
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")


@app.middleware("http")
async def security_and_request_logging_middleware(request: Request, call_next):
    request_id = uuid4().hex
    request.state.request_id = request_id
    start = time.monotonic()

    content_length = request.headers.get("content-length")
    if content_length and content_length.isdigit() and int(content_length) > settings.MAX_REQUEST_BODY_BYTES:
        response = JSONResponse(status_code=413, content={"detail": "Request body is too large."})
    else:
        response = await call_next(request)

    duration_ms = round((time.monotonic() - start) * 1000, 2)
    response.headers.setdefault("X-Request-ID", request_id)
    _apply_security_headers(response)
    logger.info(
        "http_request",
        extra={
            "request_id": request_id,
            "method": request.method,
            "path": redact_path(request.url.path),
            "status_code": response.status_code,
            "duration_ms": duration_ms,
        },
    )
    return response


app.include_router(api_router, prefix=settings.API_PREFIX)


@app.get("/health")
async def root():
    return {
        "message": f"Welcome to {settings.APP_NAME} API",
        "status": "running",
        "environment": settings.APP_ENV,
    }
