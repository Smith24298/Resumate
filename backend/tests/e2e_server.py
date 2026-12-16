"""Isolated FastAPI server used by the Playwright browser tests.

This launcher is intentionally destructive: it resets its SQLite database on
startup. The Playwright config always supplies an E2E-owned SQLite URL, and the
guards below refuse to run against PostgreSQL or a production environment.
"""

import os
from os.path import abspath, dirname, join
from uuid import UUID

import uvicorn
from backend.app.core.database.base import Base
from backend.app.core.database.session import SessionLocal, engine
from sqlalchemy.engine import make_url

import app.modules.auth.models  # noqa: F401
import app.modules.resumes.models  # noqa: F401
import app.modules.templates.models  # noqa: F401
import app.modules.users.models  # noqa: F401
from app.core.config import settings
from app.modules.auth.security import hash_password
from app.modules.resumes.models import ResumeImport, ResumeImportStatus
from app.modules.templates.services import seed_default_templates
from app.modules.users.models import User

currentDir = dirname(abspath(__file__))
e2eDataDir = abspath(join(currentDir, "../../apps/resumate/node_modules/.cache/resumate-e2e"))


def _seed_import_review_data(db) -> UUID:
    """Create a test user and a sample resume import for E2E testing.

    Returns the import_id so Playwright can navigate to the review page.
    """
    # Create test user with known credentials
    user = User(
        email="e2e@example.test",
        full_name="E2E Tester",
        hashed_password=hash_password("E2ePassw0rd!"),
    )
    db.add(user)
    db.flush()

    import_id = UUID("11111111-1111-4111-8111-111111111111")

    extraction_review = {
        "import_id": str(import_id),
        "status": "review_pending",
        "source": {
            "filename": "sample_resume.pdf",
            "parser": "affinda",
            "parser_version": "1.0",
        },
        "sections": [
            {
                "id": "22222222-2222-4222-8222-222222222222",
                "key": "personal_info",
                "label": "Personal information",
                "selected": True,
                "confidence": 0.95,
                "source_path": "data.person",
                "raw_source_data": {},
                "warnings": [],
                "entries": [
                    {
                        "id": "33333333-3333-4333-8333-333333333333",
                        "selected": True,
                        "label": "Profile",
                        "fields": [
                            {
                                "id": "44444444-4444-4444-8444-444444444444",
                                "key": "full_name",
                                "label": "Full name",
                                "value": "Jordan Avery Smith",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.98,
                                "warning": None,
                                "original_value": "Jordan Avery Smith",
                                "source_path": "data.name",
                            },
                            {
                                "id": "55555555-5555-4555-8555-555555555555",
                                "key": "profession",
                                "label": "Profession / headline",
                                "value": "Senior Software Engineer",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.9,
                                "warning": None,
                                "original_value": "Senior Software Engineer",
                                "source_path": "data.profession",
                            },
                            {
                                "id": "66666666-6666-4666-8666-666666666666",
                                "key": "email",
                                "label": "Email",
                                "value": "jordan.smith@example.com",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.99,
                                "warning": None,
                                "original_value": "jordan.smith@example.com",
                                "source_path": "data.emails[0]",
                            },
                            {
                                "id": "77777777-7777-4777-8777-777777777777",
                                "key": "phone",
                                "label": "Phone",
                                "value": "+1-555-0123",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.95,
                                "warning": None,
                                "original_value": "+1-555-0123",
                                "source_path": "data.phoneNumbers[0]",
                            },
                            {
                                "id": "88888888-8888-4888-8888-888888888888",
                                "key": "location_formatted",
                                "label": "Location",
                                "value": "New York, NY, USA",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.9,
                                "warning": None,
                                "original_value": "New York, NY, USA",
                                "source_path": "data.location.formatted",
                            },
                            {
                                "id": "99999999-9999-4999-8999-999999999999",
                                "key": "location_city",
                                "label": "City",
                                "value": "New York",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.95,
                                "warning": None,
                                "original_value": "New York",
                                "source_path": "data.location.city",
                            },
                            {
                                "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
                                "key": "location_state",
                                "label": "State",
                                "value": "NY",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.95,
                                "warning": None,
                                "original_value": "NY",
                                "source_path": "data.location.state",
                            },
                            {
                                "id": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
                                "key": "location_country",
                                "label": "Country",
                                "value": "USA",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.95,
                                "warning": None,
                                "original_value": "USA",
                                "source_path": "data.location.country",
                            },
                            {
                                "id": "cccccccc-cccc-4cccc-8cccc-cccccccccccc",
                                "key": "website",
                                "label": "Website / link",
                                "value": "https://jordansmith.dev",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.85,
                                "warning": None,
                                "original_value": "https://jordansmith.dev",
                                "source_path": "data.websites[0]",
                            },
                        ],
                        "warnings": [],
                        "confidence": 0.95,
                        "source_path": "data.person",
                        "source_data": {},
                    }
                ],
            },
            {
                "id": "dddddddd-dddd-4dddd-8dddd-dddddddddddd",
                "key": "work_experience",
                "label": "Work experience",
                "selected": True,
                "confidence": 0.88,
                "source_path": "data.workExperience",
                "raw_source_data": [],
                "warnings": [],
                "entries": [
                    {
                        "id": "eeeeeeee-eeee-4eeee-8eeee-eeeeeeeeeeee",
                        "selected": True,
                        "label": "Senior Software Engineer at TechCorp",
                        "fields": [
                            {
                                "id": "ffffffff-ffff-4ffff-8ffff-ffffffffffff",
                                "key": "job_title",
                                "label": "Job title",
                                "value": "Senior Software Engineer",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.95,
                                "warning": None,
                                "original_value": "Senior Software Engineer",
                                "source_path": "data.workExperience[0].jobTitle",
                            },
                            {
                                "id": "11111111-1111-4111-8111-111111111112",
                                "key": "organization",
                                "label": "Company / organization",
                                "value": "TechCorp",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.9,
                                "warning": None,
                                "original_value": "TechCorp",
                                "source_path": "data.workExperience[0].organization",
                            },
                            {
                                "id": "22222222-2222-4222-8222-222222222223",
                                "key": "location",
                                "label": "Location",
                                "value": "San Francisco, CA",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.85,
                                "warning": None,
                                "original_value": "San Francisco, CA",
                                "source_path": "data.workExperience[0].location",
                            },
                            {
                                "id": "33333333-3333-4333-8333-333333333334",
                                "key": "start_date",
                                "label": "Start date",
                                "value": "2020-03",
                                "value_type": "date",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.9,
                                "warning": None,
                                "original_value": {
                                    "date": "2020-03-01",
                                    "precision": "month",
                                },
                                "source_path": "data.workExperience[0].dates.start",
                            },
                            {
                                "id": "44444444-4444-4444-8444-444444444445",
                                "key": "end_date",
                                "label": "End date",
                                "value": None,
                                "value_type": "date",
                                "selected": True,
                                "editable": True,
                                "confidence": None,
                                "warning": None,
                                "original_value": None,
                                "source_path": "data.workExperience[0].dates.end",
                            },
                            {
                                "id": "55555555-5555-4555-8555-555555555556",
                                "key": "is_current",
                                "label": "Current",
                                "value": True,
                                "value_type": "boolean",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.9,
                                "warning": None,
                                "original_value": True,
                                "source_path": "data.workExperience[0].dates.end.current",
                            },
                            {
                                "id": "66666666-6666-4666-8666-666666666667",
                                "key": "description",
                                "label": "Description",
                                "value": "Led a team of 5 engineers building scalable web services. Reduced API latency by 40%.",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.92,
                                "warning": None,
                                "original_value": "Led a team of 5 engineers building scalable web services. Reduced API latency by 40%.",
                                "source_path": "data.workExperience[0].jobDescription",
                            },
                            {
                                "id": "77777777-7777-4777-8777-777777777778",
                                "key": "occupation",
                                "label": "Occupation",
                                "value": {
                                    "classification": "Software Developer",
                                    "normalizedTitle": "Senior Software Engineer",
                                    "managementLevel": "IC3",
                                },
                                "value_type": "object",
                                "selected": True,
                                "editable": False,
                                "confidence": 0.8,
                                "warning": "Complex extracted value - shown read-only",
                                "original_value": {
                                    "classification": "Software Developer",
                                    "normalizedTitle": "Senior Software Engineer",
                                    "managementLevel": "IC3",
                                },
                                "source_path": "data.workExperience[0].occupation",
                            },
                        ],
                        "warnings": [],
                        "confidence": 0.88,
                        "source_path": "data.workExperience[0]",
                        "source_data": {},
                    }
                ],
            },
            {
                "id": "88888888-8888-4888-8888-888888888889",
                "key": "education",
                "label": "Education",
                "selected": True,
                "confidence": 0.9,
                "source_path": "data.education",
                "raw_source_data": [],
                "warnings": [],
                "entries": [
                    {
                        "id": "99999999-9999-4999-8999-999999999990",
                        "selected": True,
                        "label": "B.S. Computer Science at State University",
                        "fields": [
                            {
                                "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
                                "key": "degree",
                                "label": "Degree / accreditation",
                                "value": "B.S. Computer Science",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.95,
                                "warning": None,
                                "original_value": "B.S. Computer Science",
                                "source_path": "data.education[0].accreditation.education",
                            },
                            {
                                "id": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
                                "key": "institution",
                                "label": "Institution",
                                "value": "State University",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.98,
                                "warning": None,
                                "original_value": "State University",
                                "source_path": "data.education[0].organization",
                            },
                            {
                                "id": "cccccccc-cccc-4cccc-8cccc-cccccccccccc1",
                                "key": "field_of_study",
                                "label": "Field of study",
                                "value": ["Computer Science", "Mathematics"],
                                "value_type": "list",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.9,
                                "warning": None,
                                "original_value": ["Computer Science", "Mathematics"],
                                "source_path": "data.education[0].fieldsOfStudy",
                            },
                            {
                                "id": "dddddddd-dddd-4dddd-8dddd-dddddddddddd1",
                                "key": "grade",
                                "label": "Grade / GPA",
                                "value": "3.8",
                                "value_type": "string",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.85,
                                "warning": None,
                                "original_value": "3.8",
                                "source_path": "data.education[0].grade",
                            },
                            {
                                "id": "eeeeeeee-eeee-4eeee-8eeee-eeeeeeeeeeee1",
                                "key": "start_date",
                                "label": "Start date",
                                "value": "2016-09",
                                "value_type": "date",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.9,
                                "warning": None,
                                "original_value": {
                                    "date": "2016-09-01",
                                    "precision": "month",
                                },
                                "source_path": "data.education[0].dates.start",
                            },
                            {
                                "id": "ffffffff-ffff-4ffff-8ffff-ffffffffffff1",
                                "key": "end_date",
                                "label": "End date",
                                "value": "2020-05",
                                "value_type": "date",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.9,
                                "warning": None,
                                "original_value": {
                                    "date": "2020-05-15",
                                    "precision": "month",
                                },
                                "source_path": "data.education[0].dates.end",
                            },
                            {
                                "id": "11111111-1111-4111-8111-111111111113",
                                "key": "is_current",
                                "label": "Current",
                                "value": False,
                                "value_type": "boolean",
                                "selected": True,
                                "editable": True,
                                "confidence": None,
                                "warning": None,
                                "original_value": False,
                                "source_path": "data.education[0].dates.end.current",
                            },
                        ],
                        "warnings": [],
                        "confidence": 0.9,
                        "source_path": "data.education[0]",
                        "source_data": {},
                    }
                ],
            },
            {
                "id": "22222222-2222-4222-8222-222222222224",
                "key": "skills",
                "label": "Skills",
                "selected": True,
                "confidence": 0.92,
                "source_path": "data.skills",
                "raw_source_data": [],
                "warnings": [],
                "entries": [
                    {
                        "id": "33333333-3333-4333-8333-333333333335",
                        "selected": True,
                        "label": "Skills",
                        "fields": [
                            {
                                "id": "44444444-4444-4444-8444-444444444445",
                                "key": "skill_0",
                                "label": "Python",
                                "value": {"name": "Python"},
                                "value_type": "object",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.98,
                                "warning": None,
                                "original_value": {"name": "Python"},
                                "source_path": "data.skills[0]",
                            },
                            {
                                "id": "55555555-5555-4555-8555-555555555557",
                                "key": "skill_1",
                                "label": "TypeScript",
                                "value": {"name": "TypeScript"},
                                "value_type": "object",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.95,
                                "warning": None,
                                "original_value": {"name": "TypeScript"},
                                "source_path": "data.skills[1]",
                            },
                            {
                                "id": "66666666-6666-4666-8666-666666666668",
                                "key": "skill_2",
                                "label": "React",
                                "value": {"name": "React"},
                                "value_type": "object",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.93,
                                "warning": None,
                                "original_value": {"name": "React"},
                                "source_path": "data.skills[2]",
                            },
                            {
                                "id": "77777777-7777-4777-8777-777777777779",
                                "key": "skill_3",
                                "label": "PostgreSQL",
                                "value": {"name": "PostgreSQL"},
                                "value_type": "object",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.9,
                                "warning": None,
                                "original_value": {"name": "PostgreSQL"},
                                "source_path": "data.skills[3]",
                            },
                            {
                                "id": "88888888-8888-4888-8888-888888888890",
                                "key": "skill_4",
                                "label": "Docker",
                                "value": {"name": "Docker"},
                                "value_type": "object",
                                "selected": True,
                                "editable": True,
                                "confidence": 0.88,
                                "warning": None,
                                "original_value": {"name": "Docker"},
                                "source_path": "data.skills[4]",
                            },
                        ],
                        "warnings": [],
                        "confidence": 0.92,
                        "source_path": "data.skills",
                        "source_data": [],
                    }
                ],
            },
            {
                "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa2",
                "key": "additional_info",
                "label": "Additional information",
                "selected": True,
                "confidence": None,
                "source_path": "data",
                "raw_source_data": {},
                "warnings": [
                    {
                        "code": "unknown_fields_preserved",
                        "message": "Some extracted information did not match a standard section and was preserved here.",
                        "path": "data",
                    }
                ],
                "entries": [
                    {
                        "id": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2",
                        "selected": True,
                        "label": "Unmapped extracted fields",
                        "fields": [
                            {
                                "id": "cccccccc-cccc-4cccc-8cccc-cccccccccccc2",
                                "key": "headshot",
                                "label": "Headshot",
                                "value": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGWWj0Frg==",
                                "value_type": "string",
                                "selected": False,
                                "editable": True,
                                "confidence": None,
                                "warning": None,
                                "original_value": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGWWj0Frg==",
                                "source_path": "data.headshot",
                            },
                            {
                                "id": "dddddddd-dddd-4dddd-8dddd-dddddddddddd2",
                                "key": "rawText",
                                "label": "Raw text",
                                "value": "Jordan Avery Smith\nSenior Software Engineer\nTechCorp\nSan Francisco, CA",
                                "value_type": "string",
                                "selected": False,
                                "editable": True,
                                "confidence": None,
                                "warning": None,
                                "original_value": "Jordan Avery Smith\nSenior Software Engineer\nTechCorp\nSan Francisco, CA",
                                "source_path": "data.rawText",
                            },
                            {
                                "id": "eeeeeeee-eeee-4eeee-8eeee-eeeeeeeeeeee2",
                                "key": "employment_metrics",
                                "label": "Employment metrics",
                                "value": {"years_of_experience": 6, "companies": 2},
                                "value_type": "object",
                                "selected": True,
                                "editable": True,
                                "confidence": None,
                                "warning": None,
                                "original_value": {
                                    "years_of_experience": 6,
                                    "companies": 2,
                                },
                                "source_path": "data.employment_metrics",
                            },
                        ],
                        "warnings": [],
                        "confidence": None,
                        "source_path": "data",
                        "source_data": {},
                    }
                ],
            },
        ],
        "warnings": [],
    }

    record = ResumeImport(
        id=import_id,
        user_id=user.id,
        filename="sample_resume.pdf",
        parser="affinda",
        parser_version="1.0",
        status=ResumeImportStatus.REVIEW_PENDING,
        raw_parser_response={},
        extraction_review=extraction_review,
        warnings=[],
        resume_id=None,
        error_message=None,
    )
    db.add(record)
    db.commit()
    return import_id


def main() -> None:
    url = make_url(settings.DATABASE_URL)
    if url.get_backend_name() != "sqlite":
        raise RuntimeError("The Playwright server requires a SQLite DATABASE_URL")

    if settings.APP_ENV.lower() in {"prod", "production"}:
        raise RuntimeError("The Playwright server cannot run in production")

    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        seed_default_templates(db)
        import_id = _seed_import_review_data(db)

        # Write import_id for Playwright to read
        os.makedirs(e2eDataDir, exist_ok=True)
        import_path = join(e2eDataDir, "import_id.txt")
        with open(import_path, "w") as f:
            f.write(str(import_id))

    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=8011,
        log_level="warning",
    )


if __name__ == "__main__":
    main()
