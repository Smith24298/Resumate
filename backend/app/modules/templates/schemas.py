from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ResumeTemplateResponse(BaseModel):
    """Public template metadata. No executable frontend code is stored."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    slug: str
    description: str
    category: str
    preview: dict[str, Any]
    config: dict[str, Any]
    is_active: bool
    created_at: datetime
    updated_at: datetime
