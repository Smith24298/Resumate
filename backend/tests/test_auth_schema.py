import pytest
from pydantic import ValidationError

from app.modules.auth.schemas import LoginRequest, RegisterRequest


def test_valid_registration():
    payload = RegisterRequest(
        full_name="Smith Faldu",
        email="smith@example.com",
        password="StrongPassword123!",
    )

    assert payload.full_name == "Smith Faldu"
    assert payload.email == "smith@example.com"


@pytest.mark.parametrize(
    "email",
    [
        "invalid",
        "invalid@",
        "@example.com",
        "smith@example",
        "smith example@gmail.com",
        "smith@gmail..com",
    ],
)
def test_registration_rejects_invalid_email(email):
    with pytest.raises(ValidationError):
        RegisterRequest(
            full_name="Smith Faldu",
            email=email,
            password="StrongPassword123!",
        )


@pytest.mark.parametrize(
    "password",
    [
        "short",
        "alllowercase123!",
        "ALLUPPERCASE123!",
        "NoNumbersHere!",
        "NoSpecialChar123",
    ],
)
def test_registration_rejects_weak_password(password):
    with pytest.raises(ValidationError):
        RegisterRequest(
            full_name="Smith Faldu",
            email="smith@example.com",
            password=password,
        )


@pytest.mark.parametrize(
    "password",
    [
        "Aa1!aaa",
        "Aa1!" + "a" * 125,
    ],
)
def test_registration_rejects_password_outside_length_limits(password):
    with pytest.raises(ValidationError):
        RegisterRequest(
            full_name="Smith Faldu",
            email="smith@example.com",
            password=password,
        )


@pytest.mark.parametrize(
    "password",
    [
        "Aa1!aaaa",
        "Aa1!" + "a" * 124,
    ],
)
def test_registration_accepts_password_length_boundaries(password):
    payload = RegisterRequest(
        full_name="Smith Faldu",
        email="smith@example.com",
        password=password,
    )

    assert payload.password == password


@pytest.mark.parametrize(
    "full_name",
    [
        "",
        "A",
        " " * 5,
        "A" * 101,
    ],
)
def test_registration_rejects_invalid_name(full_name):
    with pytest.raises(ValidationError):
        RegisterRequest(
            full_name=full_name,
            email="smith@example.com",
            password="StrongPassword123!",
        )


def test_email_is_normalized():
    payload = RegisterRequest(
        full_name="Smith Faldu",
        email="Smith@Example.COM",
        password="StrongPassword123!",
    )

    assert payload.email == "smith@example.com"


def test_login_accepts_valid_credentials():
    payload = LoginRequest(
        email="smith@example.com",
        password="oldpassword",
    )

    assert payload.email == "smith@example.com"
    assert payload.password == "oldpassword"


def test_login_does_not_enforce_registration_password_strength():
    payload = LoginRequest(
        email="smith@example.com",
        password="old",
    )

    assert payload.password == "old"


@pytest.mark.parametrize("password", ["", "a" * 129])
def test_login_rejects_password_outside_length_limits(password):
    with pytest.raises(ValidationError):
        LoginRequest(email="smith@example.com", password=password)
