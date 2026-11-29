from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.modules.analysis.schemas import AnalysisRequest, AnalysisResponse
from app.modules.analysis.services import analyze_resume
from app.modules.auth.dependencies import get_current_user, require_same_origin
from app.modules.resumes.services import ResumeNotFoundError, get_owned_resume
from app.modules.users.models import User

router = APIRouter(prefix="/analysis")


@router.post(
    "/resumes/{resume_id}",
    response_model=AnalysisResponse,
    dependencies=[Depends(require_same_origin)],
)
def analyze_owned_resume(
    resume_id: UUID,
    payload: AnalysisRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AnalysisResponse:
    """Compare an owned resume against a supplied job description."""

    try:
        resume = get_owned_resume(db, current_user.id, resume_id)
    except ResumeNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found",
        ) from exc

    return analyze_resume(resume.content, payload.job_description)
