"""Convert a reviewed extraction into a canonical Resumate resume document.

Only selected sections/entries/fields are used. The result is validated by the
existing canonical schema validator before persistence.
"""

from __future__ import annotations

from typing import Any
from uuid import uuid4

from app.modules.resumes.resume_import.normalization.affinda_adapter import to_richtext
from app.modules.resumes.resume_import.review_schemas import (
    ExtractionReview,
    ReviewEntry,
    ReviewField,
    ReviewSection,
)


def _id() -> str:
    return str(uuid4())


def _selected(section: ReviewSection) -> bool:
    return section.selected and any(e.selected for e in section.entries)


def _sel_entries(section: ReviewSection) -> list[ReviewEntry]:
    return [e for e in section.entries if e.selected and section.selected]


def _sel_fields(entry: ReviewEntry) -> list[ReviewField]:
    return [f for f in entry.fields if f.selected]


def _field_map(entry: ReviewEntry) -> dict[str, ReviewField]:
    return {f.key: f for f in _sel_fields(entry)}


def _text(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, str):
        s = value.strip()
        return s or None
    if isinstance(value, (int, float, bool)):
        return str(value)
    if isinstance(value, list):
        parts = [_text(v) for v in value]
        joined = ", ".join([p for p in parts if p])
        return joined or None
    if isinstance(value, dict):
        for k in (
            "formatted",
            "name",
            "label",
            "raw",
            "url",
            "text",
            "value",
            "city",
            "institution",
            "title",
        ):
            v = value.get(k)
            if isinstance(v, str) and v.strip():
                return v.strip()
        return None
    return None


def _value(field: ReviewField | None) -> Any:
    return None if field is None else field.value


def _text_field(fields: dict[str, ReviewField], *keys: str) -> str | None:
    for k in keys:
        if k in fields:
            t = _text(_value(fields[k]))
            if t:
                return t
    return None


def _date_str(value: Any) -> str | None:
    if isinstance(value, str) and value.strip():
        return value.strip()
    return None


def _build_header(sections: list[ReviewSection]) -> dict[str, Any] | None:
    personal = next((s for s in sections if s.key == "personal_info" and _selected(s)), None)
    if not personal:
        return None
    # merge selected fields from selected entries (usually one)
    merged: dict[str, ReviewField] = {}
    links: list[dict[str, str]] = []
    emails: list[str] = []
    phones: list[str] = []
    locations: list[str] = []
    for entry in _sel_entries(personal):
        for f in _sel_fields(entry):
            if f.key == "website":
                url = _text(f.value)
                if url:
                    # Normalize bare domains so they pass href validation.
                    if not url.lower().startswith(("http://", "https://", "mailto:")):
                        url = "https://" + url
                    label = "Link"
                    lower = url.lower()
                    if "linkedin" in lower:
                        label = "LinkedIn"
                    elif "github" in lower:
                        label = "GitHub"
                    links.append({"id": _id(), "label": label, "url": url})
                continue
            if f.key == "email":
                t = _text(f.value)
                if t:
                    emails.append(t)
                continue
            if f.key == "phone":
                t = _text(f.value)
                if t:
                    phones.append(t)
                continue
            if f.key.startswith("location") or f.key in {"city", "state", "country"}:
                t = _text(f.value)
                if t:
                    locations.append(t)
                continue
            merged.setdefault(f.key, f)

    full_name = _text_field(merged, "full_name") or "Imported Resume"
    headline = _text_field(merged, "profession", "headline")
    email = emails[0] if emails else ""
    phone = phones[0] if phones else None
    # prefer formatted location
    location = None
    for key in ("location_formatted", "location", "location_rawInput", "location_raw"):
        if key in merged and _text(merged[key].value):
            location = _text(merged[key].value)
            break
    if not location and locations:
        # de-dupe while preserving order
        seen = set()
        uniq = []
        for loc in locations:
            if loc.lower() not in seen:
                seen.add(loc.lower())
                uniq.append(loc)
        location = ", ".join(uniq[:4])

    data: dict[str, Any] = {"fullName": full_name, "email": email, "links": links}
    if headline:
        data["headline"] = headline
    if phone:
        data["phone"] = phone
    if location:
        data["location"] = location
    return {
        "id": _id(),
        "preset": "personal-info",
        "shape": "header",
        "title": "Personal Info",
        "visible": True,
        "data": data,
    }


def _build_summary_like(section: ReviewSection, *, preset: str, title: str) -> dict[str, Any] | None:
    entries = _sel_entries(section)
    if not entries:
        return None
    texts: list[str] = []
    for e in entries:
        for f in _sel_fields(e):
            t = _text(f.value)
            if t:
                texts.append(t)
    if not texts:
        return None
    return {
        "id": _id(),
        "preset": preset,
        "shape": "richtext",
        "title": section.label or title,
        "visible": True,
        "data": {"body": to_richtext("\n\n".join(texts))},
    }


def _build_date_range(fields: dict[str, ReviewField]) -> dict[str, Any] | None:
    start = _date_str(_value(fields.get("start_date")))
    end = _date_str(_value(fields.get("end_date")))
    current = bool(_value(fields.get("is_current"))) if "is_current" in fields else False
    if not start and not end and not current:
        return None
    return {"start": start, "end": None if current else end, "current": current}


def _build_entries_section(
    section: ReviewSection,
    *,
    preset: str,
    title: str,
    field_title: str,
    field_sub: str | None,
    field_loc: str | None,
    body_keys: list[str],
) -> dict[str, Any] | None:
    items = []
    for e in _sel_entries(section):
        fields = _field_map(e)
        item_title = _text_field(fields, field_title) or e.label or title.rstrip("s")
        item: dict[str, Any] = {"id": _id(), "title": item_title}
        if field_sub:
            sub = _text_field(fields, field_sub)
            if sub:
                item["subtitle"] = sub
        if field_loc:
            loc = _text_field(fields, field_loc)
            if loc:
                item["location"] = loc
        dr = _build_date_range(fields)
        if dr:
            item["dateRange"] = dr
        body_parts = []
        for k in body_keys:
            if k in fields:
                t = _text(fields[k].value)
                if t:
                    body_parts.append(t)
        # include any other selected fields not already used (preserve unknown/custom info)
        used = {
            field_title,
            *([field_sub] if field_sub else []),
            *([field_loc] if field_loc else []),
            "start_date",
            "end_date",
            "is_current",
            "start_date_precision",
            "end_date_precision",
            *body_keys,
        }
        for k, f in fields.items():
            if k in used:
                continue
            t = _text(f.value)
            if not t:
                continue
            # Avoid duplicating the title/subtitle/location values.
            if t in {item.get("title"), item.get("subtitle"), item.get("location")}:
                continue
            if k.startswith("unknown_") or k not in used:
                label = f.label or k
                # For known descriptive fields mapped by key name, keep label when not obvious.
                if k in {"description", "summary", "notes"}:
                    body_parts.append(t)
                else:
                    body_parts.append(f"{label}: {t}")
        if body_parts:
            item["body"] = to_richtext("\n".join(body_parts))
        # skip fully empty items
        if len(item.keys()) <= 2 and not _text_field(fields, field_title):
            # only id+title fallback; keep only if there was some signal
            if not fields:
                continue
        items.append(item)
    if not items:
        return None
    return {
        "id": _id(),
        "preset": preset,
        "shape": "entries",
        "title": section.label or title,
        "visible": True,
        "data": {"items": items},
    }


def _build_skills(section: ReviewSection) -> dict[str, Any] | None:
    groups = []
    for e in _sel_entries(section):
        values = []
        for f in _sel_fields(e):
            t = _text(f.value)
            if t:
                values.append(t)
        if values:
            groups.append({"id": _id(), "label": e.label or "Skills", "values": values})
    if not groups:
        return None
    return {
        "id": _id(),
        "preset": "skills",
        "shape": "grouped",
        "title": section.label or "Skills",
        "visible": True,
        "data": {"groups": groups},
    }


def _build_bullets(section: ReviewSection, *, preset: str, title: str) -> dict[str, Any] | None:
    items = []
    for e in _sel_entries(section):
        for f in _sel_fields(e):
            t = _text(f.value)
            if t:
                items.append({"id": _id(), "text": to_richtext(t)})
    if not items:
        return None
    return {
        "id": _id(),
        "preset": preset,
        "shape": "bullets",
        "title": section.label or title,
        "visible": True,
        "data": {"items": items},
    }


def _build_generic_fallback(section: ReviewSection) -> dict[str, Any] | None:
    # preserve selected info safely as custom entries
    items = []
    for e in _sel_entries(section):
        fields = _sel_fields(e)
        if not fields:
            continue
        title = e.label or section.label
        body_parts = []
        subtitle = None
        for f in fields:
            t = _text(f.value)
            if not t:
                continue
            if subtitle is None and f.key.lower() in {
                "organization",
                "company",
                "institution",
                "issuer",
                "subtitle",
            }:
                subtitle = t
                continue
            body_parts.append(f"{f.label}: {t}" if len(fields) > 1 else t)
        item: dict[str, Any] = {"id": _id(), "title": title}
        if subtitle:
            item["subtitle"] = subtitle
        if body_parts:
            item["body"] = to_richtext("\n".join(body_parts))
        items.append(item)
    if not items:
        return None
    return {
        "id": _id(),
        "preset": "custom",
        "shape": "entries",
        "title": section.label,
        "visible": True,
        "data": {"items": items},
    }


def build_canonical_resume_document(review: ExtractionReview, *, title_fallback: str) -> dict[str, Any]:
    sections: list[dict[str, Any]] = []
    header = _build_header(review.sections)
    if header:
        sections.append(header)

    for section in review.sections:
        if not _selected(section):
            continue
        key = section.key
        if key == "personal_info":
            continue
        if key in {"summary", "objective"}:
            built = _build_summary_like(
                section,
                preset="summary" if key == "summary" else "custom",
                title=section.label,
            )
        elif key == "work_experience":
            built = _build_entries_section(
                section,
                preset="experience",
                title="Experience",
                field_title="job_title",
                field_sub="organization",
                field_loc="location",
                body_keys=["description"],
            )
        elif key == "education":
            built = _build_entries_section(
                section,
                preset="education",
                title="Education",
                field_title="degree",
                field_sub="institution",
                field_loc="location",
                body_keys=["grade", "field_of_study", "minors"],
            )
        elif key == "projects":
            built = _build_entries_section(
                section,
                preset="projects",
                title="Projects",
                field_title="name",
                field_sub="organization",
                field_loc="location",
                body_keys=["description"],
            )
        elif key == "skills":
            built = _build_skills(section)
        elif key in {"achievements"}:
            built = _build_bullets(section, preset="achievements", title="Achievements")
        elif key in {"certifications"}:
            built = _build_entries_section(
                section,
                preset="certifications",
                title="Certifications",
                field_title="name",
                field_sub="issuer",
                field_loc=None,
                body_keys=["description"],
            )
        elif key in {"publications"}:
            built = _build_entries_section(
                section,
                preset="publications",
                title="Publications",
                field_title="title",
                field_sub="venue",
                field_loc="url",
                body_keys=["description"],
            )
        elif key in {"languages"}:
            # languages as grouped if simple values, else fallback
            groups = []
            for e in _sel_entries(section):
                vals = []
                for f in _sel_fields(e):
                    t = _text(f.value)
                    if t:
                        vals.append(t)
                if vals:
                    groups.append({"id": _id(), "label": e.label or "Languages", "values": vals})
            built = (
                {
                    "id": _id(),
                    "preset": "languages",
                    "shape": "grouped",
                    "title": section.label or "Languages",
                    "visible": True,
                    "data": {"groups": groups},
                }
                if groups
                else None
            )
        else:
            # additional_info / unknown / volunteer / associations / referees / patents etc.
            built = _build_generic_fallback(section)
        if built:
            sections.append(built)

    if not sections:
        sections.append(
            {
                "id": _id(),
                "preset": "personal-info",
                "shape": "header",
                "title": "Personal Info",
                "visible": True,
                "data": {
                    "fullName": title_fallback or "Imported Resume",
                    "email": "",
                    "links": [],
                },
            }
        )

    title = title_fallback.strip() or "Imported Resume"
    return {
        "schemaVersion": 1,
        "meta": {"title": title},
        "template": {
            "id": "classic",
            "options": {"fontSize": 10, "margin": "normal", "accent": "#176F62"},
        },
        "sections": sections,
    }
