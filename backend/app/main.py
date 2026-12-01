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
