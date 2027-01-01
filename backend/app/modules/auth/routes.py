"""Authentication HTTP routes.

Successful register/login/refresh write two HttpOnly cookies: a short-lived
`access_token` JWT and a rotating `refresh_token`. Raw tokens never appear in
the JSON response body; the browser receives only `UserResponse`.
"""

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database.dependencies import get_db
from app.core.redis.rate_limit import rate_limit
from app.modules.auth.dependencies import require_same_origin
from app.modules.auth.schemas import (
    LoginRequest,
    RegisterRequest,
    UserResponse,
)
from app.modules.auth.services import (
    RefreshTokenReuseError,
    create_access_token,
    login_user,
    logout_user,
    register_user,
    rotate_refresh_token,
)
from app.modules.users.models import User

router = APIRouter()


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_same_origin),
        Depends(
            rate_limit(
                scope="auth",
                limit=settings.RATE_LIMIT_AUTH_PER_MINUTE,
                window_seconds=60,
            )
        ),
    ],
)
def register_user_endpoint(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> UserResponse:
    try:
        result = register_user(db, payload)

    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered.",
        ) from e

    response.set_cookie(
        key="refresh_token",
        value=result.refresh_token,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/",
    )

    response.set_cookie(
        key="access_token",
        value=result.access_token,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )

    return result.user


@router.post(
    "/login",
    response_model=UserResponse,
    dependencies=[
        Depends(require_same_origin),
        Depends(
            rate_limit(
                scope="auth",
                limit=settings.RATE_LIMIT_AUTH_PER_MINUTE,
                window_seconds=60,
            )
        ),
    ],
)
def login_user_endpoint(payload: LoginRequest, response: Response, db: Session = Depends(get_db)) -> UserResponse:
    """
    Endpoint to log in a user.

    Args:
        payload (LoginRequest): The user login data.
        response (Response): The FastAPI response object.
        db (Session): The SQLAlchemy database session.

    Returns:
        LoginResult: The login result containing user info.

    Raises:
        HTTPException: If the email or password is invalid.
    """
    try:
        result = login_user(db, payload)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password") from e

    response.set_cookie(
        key="refresh_token",
        value=result.refresh_token,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,  # Convert days to seconds
        path="/",  # Set the path for the cookie
    )

    response.set_cookie(
        key="access_token",
        value=result.access_token,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,  # Convert minutes to seconds
        path="/",  # Set the path for the cookie
    )

    return result.user


@router.post(
    "/refresh-token",
    response_model=UserResponse,
    dependencies=[
        Depends(require_same_origin),
        Depends(
            rate_limit(
                scope="auth",
                limit=settings.RATE_LIMIT_AUTH_PER_MINUTE,
                window_seconds=60,
            )
        ),
    ],
)
def refresh_access_token(
    response: Response,
    refresh_token: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
) -> UserResponse:
    if refresh_token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing",
        )

    try:
        new_refresh_token, user_id = rotate_refresh_token(
            db=db,
            raw_token=refresh_token,
        )
    except RefreshTokenReuseError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token reuse detected",
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        ) from exc

    access_token = create_access_token(user_id)

    response.set_cookie(
        key="refresh_token",
        value=new_refresh_token,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="lax",
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
        path="/",
    )

    response.set_cookie(
        key="access_token",
        value=access_token,
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )

    return UserResponse.model_validate(db.get(User, user_id))


@router.post("/logout", dependencies=[Depends(require_same_origin)])
def logout_user_endpoint(
    response: Response,
    refresh_token: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
):
    logout_user(db, refresh_token)

    response.delete_cookie(
        key="refresh_token",
        path="/",
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="lax",
    )

    response.delete_cookie(
        key="access_token",
        path="/",
        httponly=True,
        secure=settings.APP_ENV == "production",
        samesite="lax",
    )

    return {"message": "Logged out successfully"}
