from fastapi import APIRouter

from app.api.routes import health
from app.modules.auth.routes import router as auth_router

api_router = APIRouter()

api_router.include_router(health.router, tags=["Health"])
api_router.include_router(auth_router, prefix="/auth", tags=["Auth"])
