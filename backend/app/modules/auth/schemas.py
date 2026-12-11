from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
)

Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        to_lower=True,
        min_length=5,
        max_length=255,
        pattern=(
            r"^[A-Za-z0-9_%+-]+(?:\.[A-Za-z0-9_%+-]+)*@"
            r"[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?"
            r"(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*"
            r"\.[A-Za-z]{2,}$"
        ),
    ),
]

FullName = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=2,
        max_length=100,
    ),
]


def validate_password_strength(value: str) -> str:
    """Apply the shared account password policy."""

    if not any(c.islower() for c in value):
        raise ValueError("Password must contain a lowercase letter")

    if not any(c.isupper() for c in value):
        raise ValueError("Password must contain an uppercase letter")

    if not any(c.isdigit() for c in value):
        raise ValueError("Password must contain a digit")

    if not any(not c.isalnum() for c in value):
        raise ValueError("Password must contain a special character")

    return value


class RegisterRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    full_name: FullName
    email: Email
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        return validate_password_strength(value)


class LoginRequest(BaseModel):
    email: Email
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    full_name: str
    created_at: datetime
    updated_at: datetime


class LoginResult(BaseModel):
    user: UserResponse
    access_token: str
    refresh_token: str


class RegisterResponse(BaseModel):
    user: UserResponse
    access_token: str
    refresh_token: str
