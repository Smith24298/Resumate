from app.core.config import settings


def test_health_edpoint(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {
        "message": f"Welcome to {settings.APP_NAME} API",
        "status": "running",
        "environment": settings.APP_ENV,
    }
