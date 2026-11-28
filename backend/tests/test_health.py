def test_health_edpoint(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
        "service": "resumate-backend",
    }


def test_health_database_endpoint(client):
    response = client.get("/api/v1/health/database")
    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
        "database": "connected",
    }
