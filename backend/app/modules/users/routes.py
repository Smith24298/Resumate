"""User profile routes.

Only `GET /users/me` exists today. It reuses the access-cookie dependency and
returns the public `UserResponse` shape.
"""

from fastapi import APIRouter, Depends

from app.modules.auth.dependencies import get_current_user
from app.modules.auth.schemas import UserResponse
from app.modules.users.models import User

router = APIRouter()


@router.get("/me", response_model=UserResponse)
def get_my_profile(
    current_user: User = Depends(get_current_user),
) -> User:
    """Return the currently authenticated user's profile."""

    return current_user
