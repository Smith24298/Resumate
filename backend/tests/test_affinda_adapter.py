from app.modules.resumes.resume_import.review_builder import build_extraction_review


def test_build_extraction_review_preserves_known_and_unknown_fields():
    affinda = {
        "meta": {"identifier": "resume-parser", "modelVersion": "1.0"},
        "data": {
            "name": {"raw": "Jane Doe", "first": "Jane", "last": "Doe"},
            "emails": ["jane@example.com"],
            "phoneNumbers": ["+1-555-5555"],
            "websites": ["https://example.com"],
            "profession": "Software Engineer",
            "summary": "Builds things.",
            "workExperience": [
                {
                    "id": 1,
                    "jobTitle": "Engineer",
                    "organization": "Acme",
                    "dates": {
                        "start": {"date": "2022-01-01", "precision": "month"},
                        "end": {"current": True},
                    },
                    "jobDescription": "Did work.",
                    "mysteryField": {"nested": True},
                }
            ],
            "education": [
                {
                    "organization": "State University",
                    "accreditation": {"education": "BSc Computer Science"},
                    "dates": {"start": {"date": "2018-08-01", "precision": "month"}},
                    "grade": {"raw": "3.8 GPA"},
                }
            ],
            "skills": [{"name": "Python"}, {"name": "SQL"}],
            "projects": [{"projectName": "Resumate", "projectDescription": "Resume tool"}],
            "certifications": [{"name": "AWS CCP"}],
            "languages": ["English"],
            "totallyUnknown": {"foo": "bar"},
        },
    }

    review = build_extraction_review(
        import_id="11111111-1111-4111-8111-111111111111",
        filename="resume.pdf",
        affinda_response=affinda,
        parser_version="1.0",
    )

    keys = [s.key for s in review.sections]
    assert "personal_info" in keys
    assert "summary" in keys
    assert "work_experience" in keys
    assert "education" in keys
    assert "projects" in keys
    assert "skills" in keys
    assert "certifications" in keys
    assert "languages" in keys
    assert "additional_info" in keys

    work = next(s for s in review.sections if s.key == "work_experience")
    field_keys = [f.key for f in work.entries[0].fields]
    assert "unknown_mysteryField" in field_keys
    unknown = next(f for f in work.entries[0].fields if f.key == "unknown_mysteryField")
    assert unknown.value == {"nested": True}

    additional = next(s for s in review.sections if s.key == "additional_info")
    assert any(f.key == "totallyUnknown" for f in additional.entries[0].fields)


def test_build_extraction_review_does_not_invent_missing_values():
    review = build_extraction_review(
        import_id="11111111-1111-4111-8111-111111111111",
        filename="resume.pdf",
        affinda_response={"data": {"name": {"raw": "Jane Doe"}}},
    )
    personal = next(s for s in review.sections if s.key == "personal_info")
    keys = [f.key for f in personal.entries[0].fields]
    assert "full_name" in keys
    assert "email" not in keys
    assert "phone" not in keys
