from fastapi.testclient import TestClient

from app.main import app
from app.core.config import settings

client = TestClient(app)

def test_health_edpoint():
    response = client.get(f"{settings.API_V1_PREFIX}/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
        "service": "resumate-backend"
    }

def test_health_database_endpoint():
    response = client.get(f"{settings.API_V1_PREFIX}/health/database")
    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
        "database": "connected"
    }