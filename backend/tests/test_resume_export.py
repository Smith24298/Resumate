from uuid import uuid4

import pytest

import app.modules.auth.models  # noqa: F401
import app.modules.resumes.models  # noqa: F401
import app.modules.users.models  # noqa: F401
from app.modules.resumes.document_validation import validate_resume_document
from app.modules.resumes.export_service import export_resume_pdf, pdf_filename
from app.modules.resumes.latex_compiler import LatexCompilationError
from app.modules.resumes.latex_generator import escape_latex, generate_latex

RESUMES_URL = "/api/v1/resumes/"


def sample_document(title: str = "My Resume", template: str = "classic") -> dict:
    return {
        "schemaVersion": 1,
        "meta": {"title": title},
        "template": {
            "id": template,
            "options": {"fontSize": 10, "margin": "normal", "accent": "#176F62"},
        },
        "sections": [
            {
                "id": "hdr",
                "preset": "personal-info",
                "shape": "header",
                "title": "Personal Info",
                "visible": True,
                "data": {
                    "fullName": "Jane Doe",
                    "email": "jane@example.com",
                    "phone": "+1 555 000 1111",
                    "location": "Toronto, CA",
                    "links": [
                        {
                            "id": "l1",
                            "label": "GitHub",
                            "url": "https://github.com/jane",
                        }
                    ],
                },
            },
            {
                "id": "sum",
                "preset": "summary",
                "shape": "richtext",
                "title": "Summary",
                "visible": True,
                "data": {
                    "body": {
                        "type": "doc",
                        "content": [
                            {
                                "type": "paragraph",
                                "content": [
                                    {"type": "text", "text": "Built "},
                                    {
                                        "type": "text",
                                        "text": "reliable",
                                        "marks": [{"type": "bold"}],
                                    },
                                    {"type": "text", "text": " systems & APIs."},
                                ],
                            }
                        ],
                    }
                },
            },
            {
                "id": "exp",
                "preset": "experience",
                "shape": "entries",
                "title": "Experience",
                "visible": True,
                "data": {
                    "items": [
                        {
                            "id": "e1",
                            "title": "Engineer",
                            "subtitle": "Acme",
                            "location": "Remote",
                            "dateRange": {
                                "start": "2021",
                                "end": None,
                                "current": True,
                            },
                            "body": {
                                "type": "doc",
                                "content": [
                                    {
                                        "type": "bulletList",
                                        "content": [
                                            {
                                                "type": "listItem",
                                                "content": [
                                                    {
                                                        "type": "paragraph",
                                                        "content": [
                                                            {
                                                                "type": "text",
                                                                "text": (
                                                                    "Improved "
                                                                    "latency 50%"
                                                                ),
                                                            }
                                                        ],
                                                    }
                                                ],
                                            }
                                        ],
                                    }
                                ],
                            },
                        }
                    ]
                },
            },
            {
                "id": "sk",
                "preset": "skills",
                "shape": "grouped",
                "title": "Skills",
                "visible": True,
                "data": {
                    "groups": [
                        {
                            "id": "g1",
                            "label": "Languages",
                            "values": ["Python", "TypeScript"],
                        }
                    ]
                },
            },
        ],
    }


def register_user(client, email=None):
    email = email or f"{uuid4().hex}@example.com"
    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Resume Test User",
            "email": email,
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 201
    return response


def create_resume(client, content=None, title="My Resume"):
    return client.post(
        RESUMES_URL,
        json={"title": title, "content": content or sample_document(title=title)},
    )


class FakeCompile:
    def __init__(self, pdf=b"%PDF-1.4 fake", should_fail=None):
        self.pdf = pdf
        self.should_fail = should_fail
        self.calls = []

    def __call__(self, latex_source: str):
        self.calls.append(latex_source)
        if self.should_fail:
            raise self.should_fail
        from app.modules.resumes.latex_compiler import CompilationResult

        return CompilationResult(pdf_bytes=self.pdf, engine="fake")


# ---------------- Unit / service ----------------


def test_escape_latex_handles_special_chars():
    assert escape_latex("50% & $ # _ { } ~ ^ \\") == (
        r"50\% \& \$ \# \_ \{ \} "
        r"\textasciitilde{} \textasciicircum{} \textbackslash{}"
    )


@pytest.mark.parametrize("template", ["classic", "modern", "technical"])
def test_generate_latex_supports_templates(template):
    doc = sample_document(template=template)
    validated = validate_resume_document(doc)
    latex = generate_latex(validated)
    assert r"\begin{document}" in latex
    assert "Jane Doe" in latex
    assert (
        "modern" in latex.lower()
        if template in {"modern", "technical"}
        else "classic" in latex.lower()
    )


def test_generate_latex_escapes_special_chars_and_unicode():
    doc = sample_document()
    doc["sections"][1]["data"]["body"]["content"][0]["content"].append(
        {"type": "text", "text": " 100% C# $ _ { } ~ ^ \\ Zoë 東京"}
    )
    latex = generate_latex(validate_resume_document(doc))
    assert r"100\%" in latex
    assert r"C\#" in latex
    assert r"\$" in latex
    assert "Zoë" in latex
    assert "東京" in latex


def test_generate_latex_handles_empty_optional_sections():
    doc = sample_document()
    doc["sections"].append(
        {
            "id": "empty",
            "preset": "custom",
            "shape": "richtext",
            "title": "Empty",
            "visible": True,
            "data": {"body": {"type": "doc", "content": [{"type": "paragraph"}]}},
        }
    )
    latex = generate_latex(validate_resume_document(doc))
    assert "Empty" in latex


def test_generate_latex_multipage_content():
    doc = sample_document()
    items = doc["sections"][2]["data"]["items"]
    for i in range(60):
        items.append(
            {
                "id": f"e{i}",
                "title": f"Role {i}",
                "subtitle": "Co",
                "location": "Remote",
                "dateRange": {"start": "2020", "end": "2021", "current": False},
                "body": {
                    "type": "doc",
                    "content": [
                        {
                            "type": "paragraph",
                            "content": [{"type": "text", "text": "Did work " * 20}],
                        }
                    ],
                },
            }
        )
    latex = generate_latex(validate_resume_document(doc))
    assert latex.count(r"\resumeEntry") >= 60


def test_export_resume_pdf_uses_compiler(monkeypatch):
    fake = FakeCompile(pdf=b"%PDF-1.7 test")
    monkeypatch.setattr("app.modules.resumes.export_service.compile_latex_to_pdf", fake)
    result = export_resume_pdf(sample_document())
    assert result.pdf_bytes.startswith(b"%PDF")
    assert fake.calls and "Jane Doe" in fake.calls[0]


def test_export_resume_pdf_rejects_invalid_document(monkeypatch):
    fake = FakeCompile()
    monkeypatch.setattr("app.modules.resumes.export_service.compile_latex_to_pdf", fake)
    with pytest.raises(Exception) as exc:
        export_resume_pdf({"schemaVersion": 1})
    assert getattr(exc.value, "status_code", None) in {400, 422}
    assert not fake.calls


def test_pdf_filename_sanitized():
    assert pdf_filename("../../etc/passwd") == "etcpasswd.pdf"
    assert pdf_filename("  My Resume: v1  ") == "My-Resume-v1.pdf"


# ---------------- API ----------------


def test_export_pdf_requires_authentication(client):
    response = client.post(f"{RESUMES_URL}{uuid4()}/export/pdf")
    assert response.status_code == 401


def test_export_pdf_rejects_cross_origin(client):
    register_user(client)
    created = create_resume(client)
    rid = created.json()["id"]
    response = client.post(
        f"{RESUMES_URL}{rid}/export/pdf", headers={"origin": "https://evil.example"}
    )
    assert response.status_code == 403


def test_export_pdf_not_found(client):
    register_user(client)
    response = client.post(f"{RESUMES_URL}{uuid4()}/export/pdf")
    assert response.status_code == 404


def test_export_pdf_forbidden_other_user(client):
    register_user(client, email="a@example.com")
    created = create_resume(client)
    rid = created.json()["id"]

    # second user
    client.post("/api/v1/auth/logout")
    register_user(client, email="b@example.com")
    response = client.post(f"{RESUMES_URL}{rid}/export/pdf")
    assert response.status_code == 404


def test_export_pdf_success_returns_pdf(client, monkeypatch):
    register_user(client)
    created = create_resume(client, title="My Resume / 2026")
    rid = created.json()["id"]
    fake = FakeCompile(pdf=b"%PDF-1.4\n1 0 obj\n%%EOF")
    monkeypatch.setattr("app.modules.resumes.routes.export_resume_pdf", fake)
    response = client.post(f"{RESUMES_URL}{rid}/export/pdf")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/pdf")
    cd = response.headers.get("content-disposition", "")
    assert "attachment" in cd
    assert ".pdf" in cd
    assert response.content.startswith(b"%PDF")


def test_export_pdf_uses_unsaved_content(client, monkeypatch):
    register_user(client)
    created = create_resume(client, title="Saved")
    rid = created.json()["id"]
    captured = {}

    def fake_export(content):
        captured["content"] = content
        from app.modules.resumes.latex_compiler import CompilationResult

        return CompilationResult(pdf_bytes=b"%PDF-1.4 unsaved", engine="fake")

    monkeypatch.setattr("app.modules.resumes.routes.export_resume_pdf", fake_export)
    payload = sample_document(title="Unsaved")
    payload["sections"][0]["data"]["fullName"] = "Unsaved Name"
    response = client.post(
        f"{RESUMES_URL}{rid}/export/pdf",
        json={"title": "Unsaved Title", "content": payload},
    )
    assert response.status_code == 200
    assert response.content.startswith(b"%PDF")
    assert captured["content"]["sections"][0]["data"]["fullName"] == "Unsaved Name"


def test_export_pdf_invalid_content_422(client):
    register_user(client)
    created = create_resume(client)
    rid = created.json()["id"]
    response = client.post(
        f"{RESUMES_URL}{rid}/export/pdf",
        json={"content": {"schemaVersion": 999}},
    )
    assert response.status_code == 422
    body = response.json()
    assert "traceback" not in str(body).lower()


def test_export_pdf_compiler_failure_safe_error(client, monkeypatch):
    register_user(client)
    created = create_resume(client)
    rid = created.json()["id"]

    def boom(_):
        raise LatexCompilationError(
            "Could not compile this resume to PDF.", status_code=422
        )

    monkeypatch.setattr("app.modules.resumes.routes.export_resume_pdf", boom)
    response = client.post(f"{RESUMES_URL}{rid}/export/pdf")
    assert response.status_code == 422
    body = response.json()
    assert "traceback" not in str(body).lower()
    assert "/tmp" not in str(body)


def test_export_pdf_timeout_safe_error(client, monkeypatch):
    register_user(client)
    created = create_resume(client)
    rid = created.json()["id"]

    def boom(_):
        raise LatexCompilationError("PDF compilation timed out.", status_code=504)

    monkeypatch.setattr("app.modules.resumes.routes.export_resume_pdf", boom)
    response = client.post(f"{RESUMES_URL}{rid}/export/pdf")
    assert response.status_code == 504
