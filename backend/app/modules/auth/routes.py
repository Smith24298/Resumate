from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.modules.auth.schemas import RegisterRequest, UserResponse
from app.modules.auth.services import register_user

router = APIRouter()


@router.post(
    "/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED
)
def register_user_endpoint(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
) -> UserResponse:
    """
    Endpoint to register a new user.

    Args:
        payload (RegisterRequest): The user registration data.
        db (Session): The SQLAlchemy database session.

    Returns:
        UserResponse: The newly created user object.

    Raises:
        HTTPException: If the email is already registered.
    """
    try:
        user = register_user(db, payload)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e)) from e
    return UserResponse.model_validate(user)
