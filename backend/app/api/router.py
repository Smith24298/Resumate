from fastapi import APIRouter

from app.api.routes import health
from app.modules.analysis.routes import router as analysis_router
from app.modules.auth.routes import router as auth_router
from app.modules.resumes.routes import router as resumes_router
from app.modules.users.routes import router as users_router

api_router = APIRouter()

api_router.include_router(health.router, tags=["Health"])
api_router.include_router(auth_router, prefix="/auth", tags=["Auth"])
api_router.include_router(users_router, prefix="/users", tags=["Users"])
api_router.include_router(resumes_router, tags=["Resumes"])
api_router.include_router(analysis_router, tags=["Analysis"])
