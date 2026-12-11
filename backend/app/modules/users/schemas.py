"""Request and response contracts for profile and user preferences."""

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.modules.auth.schemas import FullName, validate_password_strength
from app.modules.users.models import ThemePreference


class UserProfileUpdate(BaseModel):
    """The only currently editable profile field."""

    model_config = ConfigDict(extra="forbid")

    full_name: FullName


class ChangePasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value: str) -> str:
        return validate_password_strength(value)


class ChangePasswordResponse(BaseModel):
    message: str
    reauthentication_required: bool


class UserPreferencesResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True, use_enum_values=True)

    theme: ThemePreference


class UserPreferencesUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    theme: ThemePreference
