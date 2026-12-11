from app.modules.resumes.document_validation import validate_resume_document
from app.modules.resumes.resume_import.confirm_builder import (
    build_canonical_resume_document,
)
from app.modules.resumes.resume_import.review_schemas import (
    ExtractionReview,
    ReviewEntry,
    ReviewField,
    ReviewSection,
    ReviewSource,
    ReviewStatus,
)


def _field(key, label, value, *, selected=True, value_type="string", source_path="x"):
    return ReviewField(
        key=key,
        label=label,
        value=value,
        value_type=value_type,
        selected=selected,
        editable=True,
        confidence=None,
        warning=None,
        original_value=value,
        source_path=source_path,
    )


def test_confirm_builder_maps_selected_sections_and_preserves_unknown():
    review = ExtractionReview(
        import_id="11111111-1111-4111-8111-111111111111",
        status=ReviewStatus.REVIEW_PENDING,
        source=ReviewSource(filename="smith_resume.pdf", parser="affinda"),
        sections=[
            ReviewSection(
                key="personal_info",
                label="Personal information",
                selected=True,
                source_path="data.person",
                raw_source_data=None,
                entries=[
                    ReviewEntry(
                        label="Profile",
                        selected=True,
                        source_path="data.person",
                        source_data=None,
                        fields=[
                            _field("full_name", "Full name", "Jane Doe"),
                            _field("email", "Email", "jane@example.com"),
                            _field("phone", "Phone", "+1 555 5555"),
                            _field(
                                "website",
                                "Website / link",
                                "https://linkedin.com/in/jane",
                            ),
                            _field("location_formatted", "Location", "Delhi, India"),
                            _field(
                                "headline",
                                "Headline",
                                "Software Engineer",
                                selected=False,
                            ),
                        ],
                    )
                ],
            ),
            ReviewSection(
                key="summary",
                label="Summary",
                selected=True,
                source_path="data.summary",
                raw_source_data=None,
                entries=[
                    ReviewEntry(
                        label="Summary",
                        selected=True,
                        source_path="data.summary",
                        source_data="Experienced engineer.",
                        fields=[_field("summary", "Summary", "Experienced engineer.")],
                    )
                ],
            ),
            ReviewSection(
                key="work_experience",
                label="Work experience",
                selected=True,
                source_path="data.workExperience",
                raw_source_data=None,
                entries=[
                    ReviewEntry(
                        label="Engineer",
                        selected=True,
                        source_path="data.workExperience[0]",
                        source_data=None,
                        fields=[
                            _field("job_title", "Job title", "Engineer"),
                            _field("organization", "Organization", "Acme"),
                            _field("start_date", "Start date", "2022-01"),
                            _field("is_current", "Current role", True, value_type="boolean"),
                            _field(
                                "description",
                                "Description",
                                "Built systems.\n- Shipped APIs",
                            ),
                            _field("unknown_custom", "Other: custom", "Kept value"),
                        ],
                    ),
                    ReviewEntry(
                        label="Old job",
                        selected=False,
                        source_path="data.workExperience[1]",
                        source_data=None,
                        fields=[_field("job_title", "Job title", "Intern")],
                    ),
                ],
            ),
            ReviewSection(
                key="skills",
                label="Skills",
                selected=True,
                source_path="data.skills",
                raw_source_data=None,
                entries=[
                    ReviewEntry(
                        label="Skills",
                        selected=True,
                        source_path="data.skills",
                        source_data=None,
                        fields=[
                            _field(
                                "skill_0",
                                "Python",
                                {"name": "Python"},
                                value_type="object",
                            ),
                            _field("skill_1", "SQL", "SQL"),
                        ],
                    )
                ],
            ),
            ReviewSection(
                key="additional_info",
                label="Additional information",
                selected=True,
                source_path="data",
                raw_source_data=None,
                entries=[
                    ReviewEntry(
                        label="Unmapped extracted fields",
                        selected=True,
                        source_path="data",
                        source_data=None,
                        fields=[_field("hobby", "Hobby", "Chess")],
                    )
                ],
            ),
        ],
    )

    doc = build_canonical_resume_document(review, title_fallback="Smith Resume")
    validate_resume_document(doc)

    assert doc["schemaVersion"] == 1
    assert doc["meta"]["title"] == "Smith Resume"

    header = next(s for s in doc["sections"] if s["shape"] == "header")
    assert header["data"]["fullName"] == "Jane Doe"
    assert header["data"]["email"] == "jane@example.com"
    assert header["data"]["phone"] == "+1 555 5555"
    assert header["data"]["location"] == "Delhi, India"
    assert header["data"]["links"][0]["url"] == "https://linkedin.com/in/jane"
    assert "headline" not in header["data"]  # deselected

    summary = next(s for s in doc["sections"] if s["preset"] == "summary")
    assert "Experienced engineer" in str(summary["data"]["body"])

    exp = next(s for s in doc["sections"] if s["preset"] == "experience")
    assert len(exp["data"]["items"]) == 1
    item = exp["data"]["items"][0]
    assert item["title"] == "Engineer"
    assert item["subtitle"] == "Acme"
    assert item["dateRange"]["start"] == "2022-01"
    assert item["dateRange"]["current"] is True
    assert "Kept value" in str(item["body"])

    skills = next(s for s in doc["sections"] if s["preset"] == "skills")
    values = skills["data"]["groups"][0]["values"]
    assert "Python" in values
    assert "SQL" in values

    custom = next(s for s in doc["sections"] if s["preset"] == "custom")
    assert custom["data"]["items"][0]["title"] == "Unmapped extracted fields"
    assert "Chess" in str(custom["data"]["items"][0]["body"])


def test_confirm_builder_omits_unselected_sections_and_handles_missing_email():
    review = ExtractionReview(
        import_id="11111111-1111-4111-8111-111111111111",
        status=ReviewStatus.REVIEW_PENDING,
        source=ReviewSource(filename="resume.pdf", parser="affinda"),
        sections=[
            ReviewSection(
                key="personal_info",
                label="Personal information",
                selected=True,
                source_path="data",
                raw_source_data=None,
                entries=[
                    ReviewEntry(
                        label="Profile",
                        selected=True,
                        source_path="data",
                        source_data=None,
                        fields=[
                            _field("full_name", "Full name", "No Email"),
                        ],
                    )
                ],
            ),
            ReviewSection(
                key="summary",
                label="Summary",
                selected=False,
                source_path="data.summary",
                raw_source_data=None,
                entries=[
                    ReviewEntry(
                        label="Summary",
                        selected=False,
                        source_path="data.summary",
                        source_data=None,
                        fields=[_field("summary", "Summary", "Should not appear")],
                    )
                ],
            ),
        ],
    )

    doc = build_canonical_resume_document(review, title_fallback="Fallback")
    validate_resume_document(doc)
    assert all(s["preset"] != "summary" for s in doc["sections"])
    header = next(s for s in doc["sections"] if s["shape"] == "header")
    assert header["data"]["email"] == ""  # schema-required blank string when absent
