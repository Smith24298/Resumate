"""Compose the versioned HTTP API from domain routers.

`app.main` mounts this router under `settings.API_PREFIX` (`/api/v1`). Domain
modules own their routes; this file only decides URL prefixes and tags.
"""

from fastapi import APIRouter

# from app.modules.analysis.routes import router as analysis_router
from app.modules.auth.routes import router as auth_router
from app.modules.resumes.routes import router as resumes_router
from app.modules.templates.routes import router as templates_router
from app.modules.users.routes import router as users_router

api_router = APIRouter()

api_router.include_router(auth_router, prefix="/auth", tags=["Auth"])
api_router.include_router(users_router, prefix="/users", tags=["Users"])
api_router.include_router(resumes_router, prefix="/resumes", tags=["Resumes"])
api_router.include_router(templates_router, prefix="/templates", tags=["Templates"])
# api_router.include_router(analysis_router, tags=["Analysis"])
