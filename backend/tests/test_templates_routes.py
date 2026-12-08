from uuid import uuid4

from app.modules.templates.models import ResumeTemplate

TEMPLATES_URL = "/api/v1/templates/"


def test_templates_endpoint_is_public_and_returns_seeded_registry(client):
    response = client.get(TEMPLATES_URL)

    assert response.status_code == 200
    templates = response.json()
    assert [template["slug"] for template in templates] == [
        "minimal-ats",
        "professional",
        "technical",
    ]
    assert all(template["is_active"] is True for template in templates)

    for template in templates:
        assert template["name"]
        assert template["description"]
        assert template["category"]
        assert isinstance(template["preview"], dict)
        assert isinstance(template["config"], dict)
        # Registry rows never contain executable frontend code.
        assert "component" not in template
        assert "source" not in template


def test_templates_endpoint_excludes_inactive_templates(client, db_session):
    inactive = ResumeTemplate(
        id=uuid4(),
        name="Hidden Template",
        slug="hidden-template",
        description="Not selectable",
        category="Internal",
        preview={},
        config={},
        is_active=False,
    )
    db_session.add(inactive)
    db_session.flush()

    templates = client.get(TEMPLATES_URL).json()

    assert "hidden-template" not in {template["slug"] for template in templates}
