"""Template registry routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database.dependencies import get_db
from app.modules.templates.schemas import ResumeTemplateResponse
from app.modules.templates.services import list_active_templates

router = APIRouter()


@router.get("/", response_model=list[ResumeTemplateResponse])
def get_templates(db: Session = Depends(get_db)) -> list[ResumeTemplateResponse]:
    """Return the active template registry for selection UIs."""

    templates = list_active_templates(db)

    return [ResumeTemplateResponse.model_validate(template) for template in templates]
