"""Compose the versioned HTTP API from domain routers.

`app.main` mounts this router under `settings.API_PREFIX` (`/api/v1`). Domain
modules own their routes; this file only decides URL prefixes and tags.
"""

from fastapi import APIRouter

from app.modules.analysis.routes import router as analysis_router
from app.modules.applications.routes import router as applications_router
from app.modules.auth.routes import router as auth_router
from app.modules.documents.routes import router as documents_router
from app.modules.jobs.routes import router as jobs_router
from app.modules.resumes.routes import router as resumes_router
from app.modules.roadmap.routes import router as roadmap_router
from app.modules.sharing.public_routes import router as public_sharing_router
from app.modules.sharing.routes import resume_scoped_router as sharing_resume_router
from app.modules.sharing.routes import router as sharing_router
from app.modules.templates.routes import router as templates_router
from app.modules.users.routes import router as users_router
from app.modules.versions.routes import router as versions_router

api_router = APIRouter()

api_router.include_router(auth_router, prefix="/auth", tags=["Auth"])
api_router.include_router(users_router, prefix="/users", tags=["Users"])
api_router.include_router(resumes_router, prefix="/resumes", tags=["Resumes"])
api_router.include_router(templates_router, prefix="/templates", tags=["Templates"])

# Version control: nested under /resumes/{resume_id}/versions/...
api_router.include_router(versions_router, prefix="/resumes", tags=["Versions"])

# Sharing: owner-scoped management + public token-scoped reviewer access.
api_router.include_router(sharing_resume_router, prefix="/resumes", tags=["Sharing"])
api_router.include_router(sharing_router, tags=["Sharing"])
api_router.include_router(public_sharing_router, prefix="/public", tags=["Public Sharing"])

# Job intelligence, AI career advisor, document studio, tracker, roadmap.
api_router.include_router(jobs_router, prefix="/jobs", tags=["Jobs"])
api_router.include_router(analysis_router, prefix="/analysis", tags=["Analysis"])
api_router.include_router(documents_router, prefix="/documents", tags=["Documents"])
api_router.include_router(applications_router, prefix="/applications", tags=["Applications"])
api_router.include_router(roadmap_router, prefix="/roadmap", tags=["Roadmap"])
