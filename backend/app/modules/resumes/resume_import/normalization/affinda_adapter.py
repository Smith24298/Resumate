from __future__ import annotations

import re
from typing import Any

# ---------------------------------------------------------
# Rich text conversion
# ---------------------------------------------------------

BULLET_PATTERN = re.compile(r"^\s*(?:[•●▪◦‣*-])\s+(.*)$")


def to_richtext(value: str | None) -> dict[str, Any]:
    """
    Convert plain text into the Tiptap-compatible structure
    accepted by Resumate's RichTextNode model.

    Preserves paragraphs and groups consecutive bullet lines.
    """
    if not value:
        return {
            "type": "doc",
            "content": [],
        }

    lines = value.replace("\r\n", "\n").replace("\r", "\n").split("\n")

    content: list[dict[str, Any]] = []
    paragraph_lines: list[str] = []
    bullet_items: list[dict[str, Any]] = []

    def flush_paragraph() -> None:
        if paragraph_lines:
            text = " ".join(line.strip() for line in paragraph_lines)
            if text:
                content.append(
                    {
                        "type": "paragraph",
                        "content": [{"type": "text", "text": text}],
                    }
                )
            paragraph_lines.clear()

    def flush_bullets() -> None:
        if bullet_items:
            content.append(
                {
                    "type": "bulletList",
                    "content": bullet_items.copy(),
                }
            )
            bullet_items.clear()

    for line in lines:
        stripped = line.strip()

        if not stripped:
            flush_paragraph()
            flush_bullets()
            continue

        match = BULLET_PATTERN.match(line)

        if match:
            flush_paragraph()
            bullet_text = match.group(1).strip()

            if bullet_text:
                bullet_items.append(
                    {
                        "type": "listItem",
                        "content": [
                            {
                                "type": "paragraph",
                                "content": [
                                    {
                                        "type": "text",
                                        "text": bullet_text,
                                    }
                                ],
                            }
                        ],
                    }
                )
        else:
            flush_bullets()
            paragraph_lines.append(stripped)

    flush_paragraph()
    flush_bullets()

    return {
        "type": "doc",
        "content": content,
    }


# ---------------------------------------------------------
# Date conversion
# ---------------------------------------------------------


def parse_date(value: dict[str, Any] | None) -> str | None:
    """
    Convert an Affinda date object into a precision-preserving
    string.

    Examples:
        {"date": "2024-05-01", "precision": "month"} -> "2024-05"
        {"date": "2024-05-12", "precision": "day"}   -> "2024-05-12"
        {"date": "2024-01-01", "precision": "year"}  -> "2024"

    Missing dates remain None.
    """
    if not isinstance(value, dict):
        return None

    raw_date = value.get("date")
    precision = value.get("precision")

    if not isinstance(raw_date, str):
        return None

    if precision == "year":
        return raw_date[:4]

    if precision == "month":
        return raw_date[:7]

    if precision == "day":
        return raw_date[:10]

    # Unknown precision: preserve the supplied date rather
    # than assuming a precision that Affinda did not provide.
    return raw_date


def parse_date_range(
    value: dict[str, Any] | None,
) -> dict[str, Any] | None:
    """
    Convert an Affinda dateRange into Resumate's DateRange.
    """
    if not isinstance(value, dict):
        return None

    start = parse_date(value.get("start"))
    end_data = value.get("end")

    current = isinstance(end_data, dict) and end_data.get("current") is True

    end = None if current else parse_date(end_data)

    return {
        "start": start,
        "end": end,
        "current": current,
    }
