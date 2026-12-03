"""Resume export orchestration: validate -> LaTeX -> PDF."""

from __future__ import annotations

import re
from typing import Any

from app.modules.resumes.document_validation import (
    ResumeDocumentValidationError,
    validate_resume_document,
)
from app.modules.resumes.latex_compiler import CompilationResult, compile_latex_to_pdf
from app.modules.resumes.latex_generator import generate_latex


class ResumeExportError(ValueError):
    def __init__(self, message: str, *, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


def export_resume_pdf(content: dict[str, Any]) -> CompilationResult:
    try:
        validated = validate_resume_document(content)
    except ResumeDocumentValidationError as exc:
        raise ResumeExportError(
            "Resume content is invalid and cannot be exported.",
            status_code=422,
        ) from exc

    latex_source = generate_latex(validated)
    return compile_latex_to_pdf(latex_source)


_FILENAME_SAFE = re.compile(r"[^A-Za-z0-9._ -]+")


def pdf_filename(title: str | None) -> str:
    base = (title or "resume").strip() or "resume"
    base = _FILENAME_SAFE.sub("", base)
    base = re.sub(r"\s+", "-", base).strip("-._")
    base = base[:120] or "resume"
    return f"{base}.pdf"


def content_disposition(filename: str) -> str:
    # filename is sanitized to ASCII-safe chars; also provide RFC5987 filename*.
    safe = filename.replace('"', "").replace("\\", "")
    return f"attachment; filename=\"{safe}\"; filename*=UTF-8''{safe}"
