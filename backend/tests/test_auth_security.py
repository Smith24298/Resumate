import pytest

from app.modules.auth.security import hash_password, verify_password


def test_password_is_hashed():
    password = "StrongPassword123!"

    hashed_password = hash_password(password)

    assert hashed_password != password
    assert hashed_password.startswith("$argon2id$")


def test_correct_password_is_verified():
    password = "StrongPassword123!"
    hashed_password = hash_password(password)

    assert verify_password(password, hashed_password) is True


def test_incorrect_password_is_rejected():
    hashed_password = hash_password("StrongPassword123!")

    assert verify_password("WrongPassword123!", hashed_password) is False


@pytest.mark.parametrize("hashed_password", ["", "not-a-hash", "$argon2id$invalid"])
def test_invalid_password_hash_is_rejected_safely(hashed_password):
    assert verify_password("StrongPassword123!", hashed_password) is False


def test_same_password_generates_different_hashes():
    password = "StrongPassword123!"

    first_hash = hash_password(password)
    second_hash = hash_password(password)

    assert first_hash != second_hash
    assert verify_password(password, first_hash)
    assert verify_password(password, second_hash)
