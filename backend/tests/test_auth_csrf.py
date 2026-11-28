import pytest

from app.core.config import settings


@pytest.mark.parametrize(
    ("path", "payload"),
    [
        (
            "/api/v1/auth/register",
            {
                "full_name": "Test User",
                "email": "csrf@example.com",
                "password": "StrongPassword123!",
            },
        ),
        (
            "/api/v1/auth/login",
            {
                "email": "csrf@example.com",
                "password": "StrongPassword123!",
            },
        ),
        ("/api/v1/auth/refresh-token", None),
        ("/api/v1/auth/logout", None),
    ],
)
def test_auth_mutations_reject_cross_origin_requests(client, path, payload):
    response = client.post(
        path,
        json=payload,
        headers={"Origin": "https://attacker.example"},
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Cross-origin request rejected"


def test_auth_mutation_accepts_same_origin_request(client):
    origin = str(client.base_url).rstrip("/")

    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test User",
            "email": "same-origin@example.com",
            "password": "StrongPassword123!",
        },
        headers={"Origin": origin},
    )

    assert response.status_code == 201


def test_auth_mutation_accepts_requests_without_origin_header(client):
    response = client.post("/api/v1/auth/logout")

    assert response.status_code == 200


def test_auth_mutation_rejects_origin_with_path(client):
    origin = f"{settings.API_PREFIX}/auth/logout"
    response = client.post(
        "/api/v1/auth/logout",
        headers={"Origin": f"http://testserver{origin}"},
    )

    assert response.status_code == 403


@pytest.mark.parametrize(
    "origin",
    [
        "/",
        "null",
        "https://attacker.example:invalid",
        "https://user@attacker.example",
        "https://attacker.example/path",
    ],
)
def test_auth_mutation_rejects_malformed_origin(client, origin):
    response = client.post(
        "/api/v1/auth/logout",
        headers={"Origin": origin},
    )

    assert response.status_code == 403
