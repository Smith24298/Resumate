from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.auth.schemas import RegisterRequest
from app.modules.auth.security import hash_password
from app.modules.users.models import User


def register_user(db: Session, user_data: RegisterRequest) -> User:
    """
    Registers a new user in the database.

    Args:
        db (Session): The SQLAlchemy database session.
        user_data (RegisterRequest): The user registration data.

    Returns:
        User: The newly created user object.

    Raises:
        ValueError: If the email is already registered.
    """
    existing_user = db.scalar(select(User).where(User.email == user_data.email))
    if existing_user:
        raise ValueError("Email is already registered.")

    user = User(
        email=user_data.email,
        full_name=user_data.full_name,
        hashed_password=hash_password(user_data.password),
    )
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise ValueError("Email is already registered.")
    return user
