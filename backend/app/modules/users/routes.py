"""Profile, password, and appearance-preference routes."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database.dependencies import get_db
from app.modules.auth.dependencies import get_current_user, require_same_origin
from app.modules.auth.schemas import UserResponse
from app.modules.users.models import User
from app.modules.users.schemas import (
    ChangePasswordRequest,
    ChangePasswordResponse,
    UserPreferencesResponse,
    UserPreferencesUpdate,
    UserProfileUpdate,
)
from app.modules.users.services import (
    InvalidCurrentPasswordError,
    ProfileUpdateError,
    SamePasswordError,
    change_password,
    get_preferences,
    update_preferences,
    update_profile,
)

router = APIRouter()


def _require_active(user: User) -> User:
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user account.",
        )
    return user


def _clear_auth_cookies(response: Response) -> None:
    for key in ("refresh_token", "access_token"):
        response.delete_cookie(
            key=key,
            path="/",
            httponly=True,
            secure=settings.APP_ENV == "production",
            samesite="lax",
        )


@router.get("/me", response_model=UserResponse)
def get_my_profile(
    current_user: User = Depends(get_current_user),
) -> User:
    """Return the currently authenticated user's profile."""

    return _require_active(current_user)


@router.patch(
    "/me",
    response_model=UserResponse,
    dependencies=[Depends(require_same_origin)],
)
def update_my_profile(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    """Update the authenticated user's editable profile fields."""

    _require_active(current_user)

    try:
        return update_profile(db, current_user, payload.full_name)
    except ProfileUpdateError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not update your profile.",
        ) from exc


@router.post(
    "/me/change-password",
    response_model=ChangePasswordResponse,
    dependencies=[Depends(require_same_origin)],
)
def change_my_password(
    payload: ChangePasswordRequest,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChangePasswordResponse:
    """Change the password and revoke all existing refresh-token sessions."""

    _require_active(current_user)

    try:
        change_password(
            db,
            current_user,
            payload.current_password,
            payload.new_password,
        )
    except InvalidCurrentPasswordError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except SamePasswordError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except ProfileUpdateError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not change your password.",
        ) from exc

    _clear_auth_cookies(response)

    return ChangePasswordResponse(
        message="Password changed. Sign in again with your new password.",
        reauthentication_required=True,
    )


@router.get("/me/preferences", response_model=UserPreferencesResponse)
def get_my_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserPreferencesResponse:
    """Return the authenticated user's appearance preferences."""

    _require_active(current_user)

    try:
        preferences = get_preferences(db, current_user.id)
    except ProfileUpdateError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not load user preferences.",
        ) from exc

    return UserPreferencesResponse.model_validate(preferences)


@router.patch(
    "/me/preferences",
    response_model=UserPreferencesResponse,
    dependencies=[Depends(require_same_origin)],
)
def update_my_preferences(
    payload: UserPreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserPreferencesResponse:
    """Persist the authenticated user's appearance preference."""

    _require_active(current_user)

    try:
        preferences = update_preferences(db, current_user.id, payload.theme)
    except ProfileUpdateError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not update preferences.",
        ) from exc

    return UserPreferencesResponse.model_validate(preferences)
