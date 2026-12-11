"""Build a provider-independent extraction review from Affinda output.

The builder is intentionally conservative:
- it never invents values
- it preserves unknown/nested data in raw/source fields
- it records provenance paths for traceable mapping
"""

from __future__ import annotations

from typing import Any
from uuid import UUID, uuid4

from app.modules.resumes.resume_import.normalization.affinda_adapter import (
    parse_date,
    parse_date_range,
)
from app.modules.resumes.resume_import.review_schemas import (
    ExtractionReview,
    ReviewEntry,
    ReviewField,
    ReviewSection,
    ReviewSource,
    ReviewStatus,
    ReviewWarning,
)

Json = dict[str, Any]

_SENTINEL = object()


def _is_empty(value: Any) -> bool:
    return value is None or value == "" or value == [] or value == {}


def _value_type(value: Any) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "boolean"
    if isinstance(value, int | float) and not isinstance(value, bool):
        return "number"
    if isinstance(value, list):
        return "list"
    if isinstance(value, dict):
        return "object"
    return "string"


def _confidence(value: Any) -> float | None:
    if isinstance(value, dict):
        for key in ("confidence", "classificationConfidence"):
            raw = value.get(key)
            if isinstance(raw, (int, float)) and not isinstance(raw, bool):
                return float(raw)
    return None


def _raw(value: Any) -> Any:
    """JSON-safe raw value; Affinda responses are already JSON-like."""
    return value


def _field(
    key: str,
    label: str,
    value: Any,
    *,
    source_path: str,
    editable: bool = True,
    value_type: str | None = None,
    warning: str | None = None,
    confidence: float | None = None,
    selected: bool | None = None,
    original_value: Any = _SENTINEL,
) -> ReviewField:
    return ReviewField(
        id=str(uuid4()),
        key=key,
        label=label,
        value=value,
        value_type=value_type or _value_type(value),  # type: ignore[arg-type]
        selected=(not _is_empty(value)) if selected is None else selected,
        editable=editable,
        confidence=confidence,
        warning=warning,
        original_value=_raw(value) if original_value is _SENTINEL else _raw(original_value),
        source_path=source_path,
    )


def _scalar(v: Any) -> Any:
    # Keep primitives as-is; keep objects/lists for lossless review.
    return v


def _display_name(item: Any, *keys: str) -> str | None:
    if not isinstance(item, dict):
        return None
    for key in keys:
        value = item.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
        if isinstance(value, dict):
            for nested in ("name", "formatted", "raw", "value", "label"):
                nested_value = value.get(nested)
                if isinstance(nested_value, str) and nested_value.strip():
                    return nested_value.strip()
    return None


def _obj_name(value: Any) -> str | None:
    if isinstance(value, str) and value.strip():
        return value.strip()
    return _display_name(value, "name", "raw", "formatted")


def _date_field(key: str, label: str, value: Any, *, source_path: str) -> ReviewField:
    parsed = parse_date(value) if isinstance(value, dict) else None
    warning = None
    if isinstance(value, dict) and value.get("date") and parsed is None:
        warning = "Date could not be interpreted; original value preserved."
    return _field(
        key,
        label,
        parsed,
        source_path=source_path,
        value_type="date",
        warning=warning,
        confidence=_confidence(value),
    )


def _date_range_fields(value: Any, *, source_path: str) -> list[ReviewField]:
    parsed = parse_date_range(value) if isinstance(value, dict) else None
    raw_end = value.get("end") if isinstance(value, dict) else None
    end_date = None
    is_current = False
    if isinstance(raw_end, dict):
        is_current = raw_end.get("current") is True
        end_date = parse_date(raw_end) if not is_current else None
    elif parsed:
        end_date = parsed.get("end")
        is_current = bool(parsed.get("current"))
    start_date = parse_date(value.get("start")) if isinstance(value, dict) else None
    return [
        _field(
            "start_date",
            "Start date",
            start_date,
            source_path=f"{source_path}.start",
            value_type="date",
            confidence=_confidence(value.get("start")) if isinstance(value, dict) else None,
        ),
        _field(
            "end_date",
            "End date",
            end_date,
            source_path=f"{source_path}.end",
            value_type="date",
            confidence=_confidence(raw_end) if isinstance(raw_end, dict) else None,
        ),
        _field(
            "is_current",
            "Current",
            is_current,
            source_path=f"{source_path}.end.current",
            value_type="boolean",
            confidence=_confidence(raw_end) if isinstance(raw_end, dict) else None,
        ),
    ]


def _entry(
    *,
    label: str | None,
    fields: list[ReviewField],
    source_path: str,
    source_data: Any,
    confidence: float | None = None,
    warnings: list[ReviewWarning] | None = None,
) -> ReviewEntry:
    return ReviewEntry(
        id=str(uuid4()),
        selected=any(f.selected for f in fields),
        label=label,
        fields=fields,
        warnings=warnings or [],
        confidence=confidence,
        source_path=source_path,
        source_data=_raw(source_data),
    )


def _section(
    *,
    key: str,
    label: str,
    entries: list[ReviewEntry],
    source_path: str,
    raw_source_data: Any = None,
    warnings: list[ReviewWarning] | None = None,
) -> ReviewSection:
    return ReviewSection(
        id=str(uuid4()),
        key=key,
        label=label,
        selected=any(e.selected for e in entries),
        entries=entries,
        warnings=warnings or [],
        source_path=source_path,
        raw_source_data=_raw(raw_source_data),
    )


def _single_value_section(
    *,
    key: str,
    label: str,
    field_key: str,
    field_label: str,
    value: Any,
    source_path: str,
) -> ReviewSection | None:
    if _is_empty(value):
        return None
    field = _field(
        field_key,
        field_label,
        value if not isinstance(value, (dict, list)) else value,
        source_path=source_path,
        value_type=_value_type(value),
        confidence=_confidence(value),
    )
    return _section(
        key=key,
        label=label,
        entries=[
            _entry(
                label=label,
                fields=[field],
                source_path=source_path,
                source_data=value,
                confidence=_confidence(value),
            )
        ],
        source_path=source_path,
        raw_source_data=value,
    )


def _join_name_parts(*parts: Any) -> str | None:
    cleaned = [p.strip() for p in parts if isinstance(p, str) and p.strip()]
    return " ".join(cleaned) if cleaned else None


def _build_personal_info(data: Json) -> ReviewSection | None:
    # Affinda v1.0 may place name/location under `person` and contacts under `contact`.
    person = data.get("person") if isinstance(data.get("person"), dict) else {}
    contact = data.get("contact") if isinstance(data.get("contact"), dict) else {}

    name = data.get("name") if not _is_empty(data.get("name")) else person.get("name")
    location = data.get("location") if not _is_empty(data.get("location")) else person.get("location")
    emails = data.get("emails") or contact.get("emails") or []
    phones = data.get("phoneNumbers") or data.get("phoneNumberDetails") or contact.get("phoneNumbers") or []
    websites = data.get("websites") or contact.get("websites") or []
    profession = data.get("profession") or data.get("headline")

    fields: list[ReviewField] = []

    def add(key: str, label: str, value: Any, path: str, value_type: str | None = None) -> None:
        if _is_empty(value):
            return
        fields.append(
            _field(
                key,
                label,
                value,
                source_path=path,
                value_type=value_type or _value_type(value),
                confidence=_confidence(value),
            )
        )

    if isinstance(name, dict):
        formatted = name.get("formatted") or name.get("raw")
        given = name.get("first") or name.get("given")
        family = name.get("last") or name.get("family")
        middle = name.get("middle")
        full_name = formatted or _join_name_parts(given, middle, family)
        add(
            "full_name",
            "Full name",
            full_name,
            "data.person.name" if person else "data.name",
            "string",
        )
        add(
            "first_name",
            "First name",
            given,
            "data.person.name.given" if "given" in name else "data.name.first",
        )
        add(
            "last_name",
            "Last name",
            family,
            "data.person.name.family" if "family" in name else "data.name.last",
        )
        add("middle_name", "Middle name", middle, "data.name.middle")
    elif isinstance(name, str):
        add("full_name", "Full name", name, "data.name", "string")

    add("profession", "Profession / headline", profession, "data.profession", "string")

    for idx, email in enumerate(emails if isinstance(emails, list) else []):
        add(
            "email",
            "Email",
            email,
            f"data.contact.emails[{idx}]" if contact else f"data.emails[{idx}]",
            "string",
        )
    for idx, phone in enumerate(phones if isinstance(phones, list) else []):
        # Affinda v1.0 may return {formatted/raw/nationalNumber/...}
        value = phone
        if isinstance(phone, dict):
            value = phone.get("formatted") or phone.get("raw") or phone.get("nationalNumber")
        add(
            "phone",
            "Phone",
            value,
            f"data.contact.phoneNumbers[{idx}]" if contact else f"data.phoneNumbers[{idx}]",
            "string",
        )
    for idx, site in enumerate(websites if isinstance(websites, list) else []):
        value = site
        if isinstance(site, dict):
            value = site.get("url") or site.get("formatted") or site.get("domain")
        add(
            "website",
            "Website / link",
            value,
            f"data.contact.websites[{idx}]" if contact else f"data.websites[{idx}]",
            "string",
        )

    if isinstance(location, dict):
        for key, label in [
            ("formatted", "Location"),
            ("rawInput", "Location (raw)"),
            ("raw", "Location (raw)"),
            ("city", "City"),
            ("state", "State"),
            ("country", "Country"),
            ("postalCode", "Postal code"),
        ]:
            if not _is_empty(location.get(key)):
                add(
                    f"location_{key}",
                    label,
                    location.get(key),
                    f"data.location.{key}",
                    "string",
                )
    elif isinstance(location, str):
        add("location", "Location", location, "data.location", "string")

    if not fields:
        return None
    source_data = {
        "person": person or None,
        "contact": contact or None,
        "name": name,
        "profession": profession,
        "emails": emails,
        "phoneNumbers": phones,
        "websites": websites,
        "location": location,
    }
    return _section(
        key="personal_info",
        label="Personal information",
        entries=[
            _entry(
                label="Profile",
                fields=fields,
                source_path="data.person" if person else "data",
                source_data=source_data,
                confidence=_confidence(name),
            )
        ],
        source_path="data.person" if person else "data",
        raw_source_data=source_data,
    )


def _build_work(data: Json) -> ReviewSection | None:
    items = data.get("workExperience")
    if not isinstance(items, list) or not items:
        return None
    entries: list[ReviewEntry] = []
    for idx, item in enumerate(items):
        if not isinstance(item, dict):
            entries.append(
                _entry(
                    label=f"Experience {idx + 1}",
                    fields=[
                        _field(
                            "value",
                            "Value",
                            item,
                            source_path=f"data.workExperience[{idx}]",
                        )
                    ],
                    source_path=f"data.workExperience[{idx}]",
                    source_data=item,
                )
            )
            continue
        path = f"data.workExperience[{idx}]"
        org = _obj_name(item.get("organization"))
        title = item.get("jobTitle") if isinstance(item.get("jobTitle"), str) else _obj_name(item.get("jobTitle"))
        fields = [
            _field("job_title", "Job title", title, source_path=f"{path}.jobTitle"),
            _field(
                "organization",
                "Company / organization",
                org,
                source_path=f"{path}.organization",
            ),
            _field(
                "location",
                "Location",
                _obj_name(item.get("location")) or item.get("location"),
                source_path=f"{path}.location",
            ),
            *_date_range_fields(item.get("dates"), source_path=f"{path}.dates"),
            _field(
                "description",
                "Description",
                item.get("jobDescription"),
                source_path=f"{path}.jobDescription",
                value_type="string",
            ),
            _field(
                "occupation",
                "Occupation",
                item.get("occupation"),
                source_path=f"{path}.occupation",
                value_type="object",
            ),
        ]
        # Preserve unknown keys on this work item as explicit review fields.
        known = {
            "id",
            "jobTitle",
            "organization",
            "location",
            "dates",
            "jobDescription",
            "occupation",
        }
        for key, value in item.items():
            if key in known:
                continue
            fields.append(
                _field(
                    f"unknown_{key}",
                    f"Other: {key}",
                    value,
                    source_path=f"{path}.{key}",
                    value_type=_value_type(value),
                    selected=not _is_empty(value),
                )
            )
        entries.append(
            _entry(
                label=title or org or f"Experience {idx + 1}",
                fields=fields,
                source_path=path,
                source_data=item,
                confidence=_confidence(item),
            )
        )
    return _section(
        key="work_experience",
        label="Work experience",
        entries=entries,
        source_path="data.workExperience",
        raw_source_data=items,
    )


def _string_list(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    out: list[str] = []
    for item in value:
        if isinstance(item, str) and item.strip():
            out.append(item.strip())
        elif isinstance(item, dict):
            name = _display_name(item, "name", "label", "value", "raw")
            if name:
                out.append(name)
    return out


def _build_education(data: Json) -> ReviewSection | None:
    items = data.get("education")
    if not isinstance(items, list) or not items:
        return None
    entries: list[ReviewEntry] = []
    for idx, item in enumerate(items):
        if not isinstance(item, dict):
            entries.append(
                _entry(
                    label=f"Education {idx + 1}",
                    fields=[_field("value", "Value", item, source_path=f"data.education[{idx}]")],
                    source_path=f"data.education[{idx}]",
                    source_data=item,
                )
            )
            continue
        path = f"data.education[{idx}]"
        org = _obj_name(item.get("organization")) or _obj_name(item.get("institution"))
        accreditation = item.get("accreditation")
        degree = accreditation.get("education") if isinstance(accreditation, dict) else None
        if _is_empty(degree):
            degree = item.get("qualification")
        level = accreditation.get("educationLevel") if isinstance(accreditation, dict) else None
        if _is_empty(level):
            level = item.get("level")
        dates = item.get("dates") if isinstance(item.get("dates"), dict) else item.get("dateRange")
        fields = [
            _field(
                "institution",
                "Institution",
                org,
                source_path=f"{path}.organization" if item.get("organization") is not None else f"{path}.institution",
            ),
            _field(
                "degree",
                "Degree / accreditation",
                degree,
                source_path=f"{path}.accreditation.education" if isinstance(accreditation, dict) else f"{path}.qualification",
            ),
            _field(
                "education_level",
                "Education level",
                level,
                source_path=f"{path}.accreditation.educationLevel" if isinstance(accreditation, dict) else f"{path}.level",
            ),
            _field(
                "accreditation_raw",
                "Accreditation (raw)",
                accreditation.get("inputStr") if isinstance(accreditation, dict) else None,
                source_path=f"{path}.accreditation.inputStr",
            ),
            _field(
                "location",
                "Location",
                _obj_name(item.get("location")) or item.get("location"),
                source_path=f"{path}.location",
                value_type="object" if isinstance(item.get("location"), dict) else _value_type(item.get("location")),
            ),
            _field(
                "grade",
                "Grade / GPA",
                item.get("grade"),
                source_path=f"{path}.grade",
                value_type="object" if isinstance(item.get("grade"), dict) else _value_type(item.get("grade")),
            ),
            *_date_range_fields(
                dates,
                source_path=f"{path}.dates" if item.get("dates") is not None else f"{path}.dateRange",
            ),
        ]
        fields_of_study = _string_list(item.get("fieldsOfStudy"))
        if fields_of_study:
            fields.append(
                _field(
                    "field_of_study",
                    "Field of study",
                    fields_of_study,
                    source_path=f"{path}.fieldsOfStudy",
                    value_type="list",
                )
            )
        minors = _string_list(item.get("minors"))
        if minors:
            fields.append(
                _field(
                    "minors",
                    "Minors",
                    minors,
                    source_path=f"{path}.minors",
                    value_type="list",
                )
            )
        known = {
            "id",
            "organization",
            "institution",
            "accreditation",
            "qualification",
            "level",
            "location",
            "grade",
            "dates",
            "dateRange",
            "fieldsOfStudy",
            "minors",
        }
        for key, value in item.items():
            if key in known:
                continue
            fields.append(
                _field(
                    f"unknown_{key}",
                    f"Other: {key}",
                    value,
                    source_path=f"{path}.{key}",
                    value_type=_value_type(value),
                    selected=not _is_empty(value),
                )
            )
        entries.append(
            _entry(
                label=degree or org or f"Education {idx + 1}",
                fields=fields,
                source_path=path,
                source_data=item,
                confidence=_confidence(item),
            )
        )
    return _section(
        key="education",
        label="Education",
        entries=entries,
        source_path="data.education",
        raw_source_data=items,
    )


def _build_skills(data: Json) -> ReviewSection | None:
    items = data.get("skills")
    if not isinstance(items, list) or not items:
        return None
    fields: list[ReviewField] = []
    for idx, item in enumerate(items):
        path = f"data.skills[{idx}]"
        if isinstance(item, dict):
            name = item.get("name") or item.get("raw") or item.get("value")
            label = name.strip() if isinstance(name, str) and name.strip() else f"Skill {idx + 1}"
            # Preserve full object as value for lossless review; expose a readable label.
            fields.append(
                _field(
                    f"skill_{idx}",
                    label,
                    item,
                    source_path=path,
                    value_type="object",
                    confidence=_confidence(item),
                )
            )
        else:
            label = str(item).strip() if item is not None else f"Skill {idx + 1}"
            fields.append(_field(f"skill_{idx}", label or f"Skill {idx + 1}", item, source_path=path))
    return _section(
        key="skills",
        label="Skills",
        entries=[
            _entry(
                label="Skills",
                fields=fields,
                source_path="data.skills",
                source_data=items,
            )
        ],
        source_path="data.skills",
        raw_source_data=items,
    )


def _build_projects(data: Json) -> ReviewSection | None:
    items = data.get("projects")
    if not isinstance(items, list) or not items:
        return None
    entries: list[ReviewEntry] = []
    for idx, item in enumerate(items):
        path = f"data.projects[{idx}]"
        if not isinstance(item, dict):
            entries.append(
                _entry(
                    label=f"Project {idx + 1}",
                    fields=[_field("value", "Value", item, source_path=path)],
                    source_path=path,
                    source_data=item,
                )
            )
            continue
        name = _display_name(item, "projectName", "name", "title") or f"Project {idx + 1}"
        dates = item.get("dates") if isinstance(item.get("dates"), dict) else item.get("dateRange")
        fields = [
            _field(
                "name",
                "Project name",
                item.get("projectName") or item.get("name") or item.get("title"),
                source_path=f"{path}.projectName",
            ),
            _field(
                "description",
                "Description",
                item.get("projectDescription") or item.get("description") or item.get("summary"),
                source_path=f"{path}.projectDescription",
            ),
            _field(
                "location",
                "Location",
                _obj_name(item.get("location")) or item.get("location"),
                source_path=f"{path}.location",
                value_type="object" if isinstance(item.get("location"), dict) else _value_type(item.get("location")),
            ),
            _field(
                "organization",
                "Organization",
                _obj_name(item.get("organization")) or item.get("organization"),
                source_path=f"{path}.organization",
            ),
            *_date_range_fields(
                dates,
                source_path=f"{path}.dates" if item.get("dates") is not None else f"{path}.dateRange",
            ),
        ]
        known = {
            "id",
            "projectName",
            "name",
            "title",
            "projectDescription",
            "description",
            "summary",
            "location",
            "organization",
            "dates",
            "dateRange",
        }
        for key, value in item.items():
            if key in known:
                continue
            fields.append(
                _field(
                    f"unknown_{key}",
                    f"Other: {key}",
                    value,
                    source_path=f"{path}.{key}",
                    value_type=_value_type(value),
                    selected=not _is_empty(value),
                )
            )
        entries.append(
            _entry(
                label=name,
                fields=fields,
                source_path=path,
                source_data=item,
                confidence=_confidence(item),
            )
        )
    return _section(
        key="projects",
        label="Projects",
        entries=entries,
        source_path="data.projects",
        raw_source_data=items,
    )


def _build_generic_list_section(
    *,
    data: Json,
    data_key: str,
    section_key: str,
    label: str,
    name_keys: tuple[str, ...],
) -> ReviewSection | None:
    items = data.get(data_key)
    if not isinstance(items, list) or not items:
        return None
    entries: list[ReviewEntry] = []
    for idx, item in enumerate(items):
        path = f"data.{data_key}[{idx}]"
        if isinstance(item, dict):
            entry_label = _display_name(item, *name_keys) or f"{label.rstrip('s')} {idx + 1}"
            fields: list[ReviewField] = []
            for key, value in item.items():
                fields.append(
                    _field(
                        key,
                        key.replace("_", " ").capitalize(),
                        value,
                        source_path=f"{path}.{key}",
                        value_type=_value_type(value),
                        selected=not _is_empty(value),
                        confidence=_confidence(value) if isinstance(value, dict) else None,
                    )
                )
            if not fields:
                fields.append(_field("value", "Value", item, source_path=path, value_type="object"))
            entries.append(
                _entry(
                    label=entry_label,
                    fields=fields,
                    source_path=path,
                    source_data=item,
                    confidence=_confidence(item),
                )
            )
        else:
            entries.append(
                _entry(
                    label=f"{label.rstrip('s')} {idx + 1}",
                    fields=[
                        _field(
                            "value",
                            "Value",
                            item,
                            source_path=path,
                            value_type=_value_type(item),
                        )
                    ],
                    source_path=path,
                    source_data=item,
                )
            )
    return _section(
        key=section_key,
        label=label,
        entries=entries,
        source_path=f"data.{data_key}",
        raw_source_data=items,
    )


def _build_languages(data: Json) -> ReviewSection | None:
    # Affinda may use languages or languageCodes; preserve both.
    items = data.get("languages")
    if not isinstance(items, list) or not items:
        items = data.get("languageCodes")
    if not isinstance(items, list) or not items:
        return None
    return _build_generic_list_section(
        data={"languages": items},
        data_key="languages",
        section_key="languages",
        label="Languages",
        name_keys=("name", "language", "raw", "code"),
    )


def _build_additional_info(data: Json, used_keys: set[str]) -> ReviewSection | None:
    unknown: dict[str, Any] = {}
    for key, value in data.items():
        if key in used_keys or _is_empty(value):
            continue
        unknown[key] = value
    if not unknown:
        return None
    fields = []
    for key, value in unknown.items():
        selected = True
        # Preserve parser artifacts for traceability, but don't default-select noisy blobs.
        if key in {"rawText", "redactedText", "headshot"}:
            selected = False
        fields.append(
            _field(
                key,
                key.replace("_", " ").capitalize(),
                value,
                source_path=f"data.{key}",
                value_type=_value_type(value),
                selected=selected,
            )
        )
    return _section(
        key="additional_info",
        label="Additional information",
        entries=[
            _entry(
                label="Unmapped extracted fields",
                fields=fields,
                source_path="data",
                source_data=unknown,
                warnings=[
                    ReviewWarning(
                        code="unmapped_fields",
                        message="These fields were extracted but do not map to a standard section yet. You can still review and keep them.",
                        path="data",
                    )
                ],
            )
        ],
        source_path="data",
        raw_source_data=unknown,
        warnings=[
            ReviewWarning(
                code="unknown_fields_preserved",
                message="Some extracted information did not match a standard section and was preserved here.",
                path="data",
            )
        ],
    )


def build_extraction_review(
    *,
    import_id: UUID | str,
    filename: str,
    affinda_response: dict[str, Any] | None,
    parser_version: str | None = None,
) -> ExtractionReview:
    if not isinstance(affinda_response, dict):
        # Preserve unexpected top-level payloads instead of crashing.
        affinda_response = {"raw": affinda_response}

    data = affinda_response.get("data")
    if not isinstance(data, dict):
        # Some parser responses may return the payload at top level or use a different shape.
        if isinstance(data, list):
            data = {"items": data}
        elif data is None:
            reserved = {"meta", "error", "errors", "warnings", "status", "raw"}
            maybe_data = {k: v for k, v in affinda_response.items() if k not in reserved}
            data = maybe_data if maybe_data else {}
        else:
            data = {"value": data}

    sections: list[ReviewSection] = []
    used_keys: set[str] = set()
    warnings: list[ReviewWarning] = []

    def add(section: ReviewSection | None, *keys: str) -> None:
        if section is None:
            return
        sections.append(section)
        used_keys.update(keys)

    def safe_add(builder_name: str, builder, *keys: str) -> None:
        try:
            add(builder(), *keys)
        except Exception:
            warnings.append(
                ReviewWarning(
                    code="section_build_failed",
                    message=f"Could not fully parse {builder_name}; raw data was preserved for review when possible.",
                    path="data",
                )
            )

    personal = None
    try:
        personal = _build_personal_info(data)
    except Exception:
        warnings.append(
            ReviewWarning(
                code="section_build_failed",
                message="Could not fully parse personal information; raw data was preserved for review when possible.",
                path="data.person",
            )
        )
    add(
        personal,
        "name",
        "profession",
        "emails",
        "phoneNumbers",
        "phoneNumberDetails",
        "websites",
        "location",
        "person",
        "contact",
        "headline",
    )

    safe_add(
        "summary",
        lambda: _single_value_section(
            key="summary",
            label="Summary",
            field_key="summary",
            field_label="Summary",
            value=data.get("summary"),
            source_path="data.summary",
        ),
        "summary",
    )

    safe_add(
        "objective",
        lambda: _single_value_section(
            key="objective",
            label="Objective",
            field_key="objective",
            field_label="Objective",
            value=data.get("objective"),
            source_path="data.objective",
        ),
        "objective",
    )

    safe_add("work experience", lambda: _build_work(data), "workExperience")
    safe_add("education", lambda: _build_education(data), "education")
    safe_add("projects", lambda: _build_projects(data), "projects")
    safe_add("skills", lambda: _build_skills(data), "skills")
    safe_add(
        "certifications",
        lambda: _build_generic_list_section(
            data=data,
            data_key="certifications",
            section_key="certifications",
            label="Certifications",
            name_keys=("name", "certification", "title"),
        ),
        "certifications",
    )
    safe_add("languages", lambda: _build_languages(data), "languages", "languageCodes")
    safe_add(
        "achievements",
        lambda: _build_generic_list_section(
            data=data,
            data_key="achievements",
            section_key="achievements",
            label="Achievements",
            name_keys=("name", "title"),
        ),
        "achievements",
    )
    safe_add(
        "publications",
        lambda: _build_generic_list_section(
            data=data,
            data_key="publications",
            section_key="publications",
            label="Publications",
            name_keys=("name", "title"),
        ),
        "publications",
    )
    safe_add(
        "volunteer experience",
        lambda: _build_generic_list_section(
            data=data,
            data_key="volunteerWork",
            section_key="volunteer",
            label="Volunteer experience",
            name_keys=("organization", "role", "title"),
        ),
        "volunteerWork",
    )
    safe_add(
        "associations",
        lambda: _build_generic_list_section(
            data=data,
            data_key="associations",
            section_key="associations",
            label="Associations",
            name_keys=("name", "organization", "title"),
        ),
        "associations",
    )
    safe_add(
        "references",
        lambda: _build_generic_list_section(
            data=data,
            data_key="referees",
            section_key="referees",
            label="References",
            name_keys=("name", "fullName"),
        ),
        "referees",
    )
    safe_add(
        "patents",
        lambda: _build_generic_list_section(
            data=data,
            data_key="patents",
            section_key="patents",
            label="Patents",
            name_keys=("name", "title"),
        ),
        "patents",
    )

    # Preserve any remaining unknown top-level fields.
    try:
        add(_build_additional_info(data, used_keys))
    except Exception:
        warnings.append(
            ReviewWarning(
                code="unknown_fields_capture_failed",
                message="Some extracted fields could not be organized automatically; raw extracted data was preserved.",
                path="data",
            )
        )
        if data:
            sections.append(
                _section(
                    key="additional_info",
                    label="Additional information",
                    entries=[
                        _entry(
                            label="Extracted data",
                            fields=[
                                _field(
                                    "raw_data",
                                    "Raw extracted data",
                                    data,
                                    source_path="data",
                                    value_type="object",
                                    selected=False,
                                    editable=False,
                                )
                            ],
                            source_path="data",
                            source_data=data,
                        )
                    ],
                    source_path="data",
                    raw_source_data=data,
                )
            )
    if not sections:
        warnings.append(
            ReviewWarning(
                code="no_data_extracted",
                message="The parser did not return recognizable resume fields. You can still review raw extracted data if present.",
                path="data",
            )
        )
        # If there's any data at all, preserve it.
        if data:
            sections.append(
                _section(
                    key="additional_info",
                    label="Additional information",
                    entries=[
                        _entry(
                            label="Extracted data",
                            fields=[
                                _field(
                                    "raw_data",
                                    "Raw extracted data",
                                    data,
                                    source_path="data",
                                    value_type="object",
                                    selected=True,
                                )
                            ],
                            source_path="data",
                            source_data=data,
                        )
                    ],
                    source_path="data",
                    raw_source_data=data,
                )
            )

    return ExtractionReview(
        import_id=import_id,
        status=ReviewStatus.REVIEW_PENDING,
        source=ReviewSource(
            filename=filename,
            parser="affinda",
            parser_version=parser_version,
        ),
        sections=sections,
        warnings=warnings,
    )
