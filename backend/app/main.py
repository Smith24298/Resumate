"""FastAPI application entry point.

`app.main:app` is the object uvicorn serves. This module only builds the app,
mounts the versioned API router, and exposes the unauthenticated `/health`
probe. There is no CORS middleware by design: the SPA and API share an origin,
and cookie-authenticated mutations enforce same-origin checks in the routers.
"""

from fastapi import FastAPI

from app.api.router import api_router
from app.core.config import settings

app = FastAPI(
    title=settings.APP_NAME,
    description="AI-powered resume builder and job application assistant",
    version="1.0.0",
    debug=settings.DEBUG,
)

app.include_router(api_router, prefix=settings.API_PREFIX)


@app.get("/health")
async def root():
    return {
        "message": f"Welcome to {settings.APP_NAME} API",
        "status": "running",
        "environment": settings.APP_ENV,
    }
