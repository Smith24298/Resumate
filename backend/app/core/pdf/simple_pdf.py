"""Minimal paginated PDF builder (PyMuPDF) for cover letters and career documents.

Uses built-in PDF fonts only, so it works identically without LaTeX, Docker, or
network access. Produces real, standards-compliant PDF files.
"""

from __future__ import annotations

import pymupdf

PAGE_WIDTH = 595.0
PAGE_HEIGHT = 842.0
MARGIN_X = 56.0
MARGIN_TOP = 60.0
MARGIN_BOTTOM = 60.0

_PUNCT_MAP = str.maketrans(
    {
        "—": "-",
        "–": "-",
        "‘": "'",
        "’": "'",
        "“": '"',
        "”": '"',
        "•": "-",
        "…": "...",
        "\u00a0": " ",
    }
)


def _pdf_safe(text: str) -> str:
    mapped = text.translate(_PUNCT_MAP)
    return mapped.encode("latin-1", errors="replace").decode("latin-1")


def _wrap_line(text: str, fontname: str, fontsize: float, max_width: float) -> list[str]:
    words = text.split(" ")
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip() if current else word
        if pymupdf.get_text_length(candidate, fontname=fontname, fontsize=fontsize) <= max_width:
            current = candidate
        else:
            if current:
                lines.append(current)
            # Hard-break very long tokens (e.g. URLs).
            if pymupdf.get_text_length(word, fontname=fontname, fontsize=fontsize) > max_width:
                chunk = ""
                for char in word:
                    if pymupdf.get_text_length(chunk + char, fontname=fontname, fontsize=fontsize) <= max_width:
                        chunk += char
                    else:
                        lines.append(chunk)
                        chunk = char
                current = chunk
            else:
                current = word
    if current or not lines:
        lines.append(current)
    return lines


def build_simple_pdf(
    title: str,
    meta_lines: list[str],
    body: str,
    *,
    footer: str | None = None,
) -> bytes:
    """Render a clean multi-page A4 PDF from plain-text paragraphs."""
    doc = pymupdf.open()
    max_width = PAGE_WIDTH - 2 * MARGIN_X
    limit_y = PAGE_HEIGHT - MARGIN_BOTTOM

    page = doc.new_page(width=PAGE_WIDTH, height=PAGE_HEIGHT)
    y = MARGIN_TOP

    def ensure_space(height: float) -> None:
        nonlocal page, y
        if y + height > limit_y:
            page = doc.new_page(width=PAGE_WIDTH, height=PAGE_HEIGHT)
            y = MARGIN_TOP

    for line in _wrap_line(_pdf_safe(title.strip()) or "Document", "hebo", 16.0, max_width):
        ensure_space(22.0)
        page.insert_text((MARGIN_X, y), line, fontname="hebo", fontsize=16.0, color=(0.06, 0.18, 0.16))
        y += 21.0
    y += 4.0

    for meta in meta_lines:
        cleaned = _pdf_safe(meta).strip()
        if not cleaned:
            continue
        for wrapped in _wrap_line(cleaned, "helv", 9.5, max_width):
            ensure_space(14.0)
            page.insert_text((MARGIN_X, y), wrapped, fontname="helv", fontsize=9.5, color=(0.35, 0.38, 0.37))
            y += 13.0
    if meta_lines:
        y += 10.0

    paragraphs = (body or "").splitlines()
    for raw_paragraph in paragraphs:
        cleaned = _pdf_safe(raw_paragraph).strip()
        if not cleaned:
            y += 8.0
            continue
        for wrapped in _wrap_line(cleaned, "helv", 10.5, max_width):
            ensure_space(15.0)
            page.insert_text((MARGIN_X, y), wrapped, fontname="helv", fontsize=10.5, color=(0.12, 0.13, 0.14))
            y += 14.5

    if footer:
        for page_obj in doc:
            text = _pdf_safe(footer)
            page_obj.insert_text(
                (MARGIN_X, PAGE_HEIGHT - 28),
                text,
                fontname="helv",
                fontsize=8.0,
                color=(0.5, 0.52, 0.52),
            )

    pdf_bytes = doc.tobytes(garbage=4, deflate=True)
    doc.close()
    return pdf_bytes
