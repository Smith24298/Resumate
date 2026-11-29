from uuid import UUID, uuid4

RESUMES_URL = "/api/v1/resumes"
PASSWORD = "StrongPassword123!"


def login(client, label: str) -> None:
    email = f"{label}-{uuid4().hex}@example.com"
    assert (
        client.post(
            "/api/v1/auth/register",
            json={
                "full_name": f"{label.title()} User",
                "email": email,
                "password": PASSWORD,
            },
        ).status_code
        == 201
    )
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": email, "password": PASSWORD},
        ).status_code
        == 200
    )


def create_resume(client) -> dict:
    response = client.post(
        RESUMES_URL,
        json={
            "title": "Python Engineer",
            "content": {
                "summary": "Backend engineer focused on Python services.",
                "skills": ["Python", "Django"],
                "experience": [
                    {
                        "role": "Engineer",
                        "company": "Example Co",
                        "description": "Built REST APIs with Python and Django.",
                    }
                ],
                "education": [
                    {
                        "degree": "BSc",
                        "field_of_study": "Computer Science",
                        "school": "Example University",
                    }
                ],
            },
        },
    )
    assert response.status_code == 201
    return response.json()


def test_resume_content_is_normalized(client):
    login(client, "normalizer")
    response = client.post(
        RESUMES_URL,
        json={"title": "Normalized", "content": {"skills": "Python, SQL"}},
    )

    assert response.status_code == 201
    assert response.json()["content"]["skills"] == ["Python", "SQL"]
    assert response.json()["content"]["summary"] == ""
    assert response.json()["content"]["experience"] == []


def test_job_description_analysis_is_explainable(client):
    login(client, "analyzer")
    resume = create_resume(client)

    response = client.post(
        f"/api/v1/analysis/resumes/{resume['id']}",
        json={
            "job_description": (
                "We need a Python engineer with Django and REST API experience. "
                "You will build Python services, document REST endpoints, and work "
                "with PostgreSQL. Strong communication skills are required."
            )
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert 0 <= data["score"] <= 100
    assert data["keyword_coverage"] > 0
    assert "python" in data["matched_keywords"]
    assert "django" in data["matched_keywords"]
    assert data["strengths"]
    assert data["suggestions"]
    assert (
        data["suggestions"][-1]
        == "Never add skills or experience you cannot honestly support."
    )


def test_analysis_requires_usable_job_description(client):
    login(client, "bad-analysis")
    resume = create_resume(client)

    response = client.post(
        f"/api/v1/analysis/resumes/{resume['id']}",
        json={"job_description": "short"},
    )

    assert response.status_code == 422


def test_analysis_requires_ownership_and_authentication(client):
    login(client, "analysis-owner")
    resume = create_resume(client)
    analysis_url = f"/api/v1/analysis/resumes/{resume['id']}"
    body = {"job_description": "A sufficiently detailed job description for testing."}

    client.cookies.clear()
    assert client.post(analysis_url, json=body).status_code == 401

    login(client, "analysis-other")
    assert client.post(analysis_url, json=body).status_code == 404


def test_analysis_rejects_cross_origin(client):
    login(client, "analysis-origin")
    resume = create_resume(client)

    response = client.post(
        f"/api/v1/analysis/resumes/{resume['id']}",
        json={
            "job_description": "A sufficiently detailed job description for testing."
        },
        headers={"Origin": "https://evil.example"},
    )

    assert response.status_code == 403


def test_pdf_export_returns_pdf(client):
    login(client, "pdf")
    resume = create_resume(client)

    response = client.get(f"{RESUMES_URL}/{resume['id']}/pdf")

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert f"resume-{resume['id']}.pdf" in response.headers["content-disposition"]
    assert response.content.startswith(b"%PDF")


def test_pdf_export_requires_ownership_and_authentication(client):
    login(client, "pdf-owner")
    resume = create_resume(client)
    pdf_url = f"{RESUMES_URL}/{resume['id']}/pdf"

    client.cookies.clear()
    assert client.get(pdf_url).status_code == 401

    login(client, "pdf-other")
    assert client.get(pdf_url).status_code == 404


def test_pdf_export_rejects_invalid_id(client):
    login(client, "pdf-id")
    assert client.get(f"{RESUMES_URL}/{UUID(int=0)}/pdf").status_code == 404
