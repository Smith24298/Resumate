import textwrap
from typing import Any

import pymupdf

from app.modules.resumes.models import Resume

_PAGE_WIDTH = 48
_TOP_MARGIN = 48
_BOTTOM_LIMIT = 780
_LINE_HEIGHT = 15


def _string(value: Any) -> str:
    if value is None:
        return ""
    return str(value)


def _ascii_safe(value: str) -> str:
    return "".join(char if 32 <= ord(char) < 256 else "?" for char in value)


def _document_lines(resume: Resume) -> list[tuple[str, bool]]:
    content = resume.content if isinstance(resume.content, dict) else {}
    lines: list[tuple[str, bool]] = [(_string(resume.title), True), ("", False)]

    lines.append(("PROFESSIONAL SUMMARY", True))
    lines.append((_string(content.get("summary")) or "Not provided.", False))
    lines.append(("", False))

    lines.append(("SKILLS", True))
    skills = content.get("skills")
    if isinstance(skills, list):
        lines.append(
            (", ".join(_string(item) for item in skills) or "Not provided.", False)
        )
    else:
        lines.append((_string(skills) or "Not provided.", False))
    lines.append(("", False))

    lines.append(("EXPERIENCE", True))
    experience = content.get("experience")
    if isinstance(experience, list) and experience:
        for entry in experience:
            if not isinstance(entry, dict):
                lines.append((_string(entry), False))
                continue
            role = _string(entry.get("role"))
            company = _string(entry.get("company"))
            dates = " – ".join(
                part
                for part in (
                    _string(entry.get("start_date")),
                    _string(entry.get("end_date")),
                )
                if part
            )
            heading = " | ".join(part for part in (role, company, dates) if part)
            lines.append((heading or "Experience entry", False))
            description = _string(entry.get("description"))
            if description:
                lines.append((description, False))
    else:
        lines.append(("Not provided.", False))
    lines.append(("", False))

    lines.append(("EDUCATION", True))
    education = content.get("education")
    if isinstance(education, list) and education:
        for entry in education:
            if not isinstance(entry, dict):
                lines.append((_string(entry), False))
                continue
            parts = [
                _string(entry.get("degree")),
                _string(entry.get("field_of_study")),
                _string(entry.get("school")),
                _string(entry.get("graduation_year")),
            ]
            lines.append(
                (" | ".join(part for part in parts if part) or "Education entry", False)
            )
    else:
        lines.append(("Not provided.", False))

    return lines


def generate_resume_pdf(resume: Resume) -> bytes:
    """Render a simple, deterministic PDF from a stored resume document."""

    document = pymupdf.open()
    page = document.new_page()
    y = _TOP_MARGIN

    for text, is_heading in _document_lines(resume):
        safe = _ascii_safe(text)
        wrapped = textwrap.wrap(safe, width=95) if safe else [""]
        for line in wrapped:
            if y > _BOTTOM_LIMIT:
                page = document.new_page()
                y = _TOP_MARGIN
            page.insert_text(
                (_PAGE_WIDTH, y),
                line,
                fontname="helv",
                fontsize=11 if is_heading else 10,
            )
            y += _LINE_HEIGHT if not is_heading else _LINE_HEIGHT + 3

    pdf_bytes = document.tobytes()
    document.close()
    return pdf_bytes
