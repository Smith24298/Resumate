"""Deterministic plain-text and fact extraction from canonical resume JSON.

Every extracted string comes verbatim from the stored canonical document (no
LLM involvement), so downstream verification and grounding checks can trace
each quote back to a section id, item id, and field path.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any
from uuid import uuid4

_DEGREE_RE = re.compile(
    r"\b(?:Ph\.?\s?D\.?|Doctorate|M\.?S\.?c?\.?|M\.?B\.?A\.?|M\.?Tech|M\.?A\.?|Master(?:'s)?|"
    r"B\.?S\.?c?\.?|B\.?Tech|B\.?A\.?|Bachelor(?:'s)?|Associate(?:'s)?)\b(?:\s+(?:of\s+)?[A-Za-z &]{1,60})?",
    re.IGNORECASE,
)


def inline_text(node: Any) -> str:
    if not isinstance(node, dict):
        return ""
    node_type = node.get("type")
    if node_type == "text":
        return str(node.get("text") or "")
    if node_type == "hardBreak":
        return " "
    parts = [inline_text(child) for child in node.get("content") or []]
    return "".join(parts)


def richtext_blocks(node: Any) -> list[str]:
    """Extract non-empty paragraph/list-item strings from a rich-text document."""
    if not isinstance(node, dict):
        return []
    node_type = node.get("type")
    if node_type in {"doc", None} or node_type in {"bulletList", "orderedList"}:
        blocks: list[str] = []
        for child in node.get("content") or []:
            blocks.extend(richtext_blocks(child))
        return blocks
    if node_type == "listItem":
        texts = [t for t in (richtext_blocks(c) for c in (node.get("content") or [])) if t]
        joined = " ".join(text for group in texts for text in group).strip()
        return [joined] if joined else []
    text = inline_text(node).strip()
    return [text] if text else []


def plain_text_to_richtext(text: str) -> dict[str, Any]:
    paragraphs: list[dict[str, Any]] = []
    for line in text.splitlines() or [text]:
        cleaned = line.strip()
        if cleaned:
            paragraphs.append(
                {
                    "type": "paragraph",
                    "content": [{"type": "text", "text": cleaned}],
                }
            )
    if not paragraphs:
        paragraphs.append({"type": "paragraph"})
    return {"type": "doc", "content": paragraphs}


def replace_richtext_text(original: dict[str, Any] | None, new_text: str) -> dict[str, Any]:
    """Return a canonical rich-text doc replacing text with `new_text`."""
    del original  # Structured replacement is deterministic and schema-safe.
    return plain_text_to_richtext(new_text)


@dataclass
class ResumeFacts:
    full_name: str = ""
    email: str = ""
    phone: str = ""
    headline: str = ""
    location: str = ""
    links: list[str] = field(default_factory=list)
    skills: list[str] = field(default_factory=list)
    skill_groups: list[dict[str, Any]] = field(default_factory=list)
    entries: list[dict[str, Any]] = field(default_factory=list)
    bullet_items: list[dict[str, Any]] = field(default_factory=list)
    richtext_items: list[dict[str, Any]] = field(default_factory=list)
    degrees: list[str] = field(default_factory=list)
    certifications: list[str] = field(default_factory=list)
    all_text: str = ""


def extract_resume_facts(content: dict[str, Any] | None) -> ResumeFacts:
    facts = ResumeFacts()
    if not isinstance(content, dict):
        return facts

    seen_skills: set[str] = set()
    text_parts: list[str] = []

    sections = content.get("sections")
    if not isinstance(sections, list):
        return facts

    for section in sections:
        if not isinstance(section, dict):
            continue
        section_id = str(section.get("id") or "")
        section_title = str(section.get("title") or "")
        preset = str(section.get("preset") or "")
        shape = section.get("shape")
        data = section.get("data") if isinstance(section.get("data"), dict) else {}
        visible = section.get("visible", True)
        text_parts.append(section_title)

        if shape == "header":
            facts.full_name = str(data.get("fullName") or facts.full_name)
            facts.email = str(data.get("email") or facts.email)
            facts.phone = str(data.get("phone") or facts.phone)
            facts.headline = str(data.get("headline") or facts.headline)
            facts.location = str(data.get("location") or facts.location)
            for field_key in ("fullName", "headline", "email", "phone", "location"):
                if data.get(field_key):
                    text_parts.append(str(data[field_key]))
            for link in data.get("links") or []:
                if isinstance(link, dict) and link.get("url"):
                    facts.links.append(str(link["url"]))
                    if link.get("label"):
                        text_parts.append(str(link["label"]))

        elif shape == "grouped":
            for group in data.get("groups") or []:
                if not isinstance(group, dict):
                    continue
                values = [str(v).strip() for v in (group.get("values") or []) if str(v).strip()]
                label = str(group.get("label") or "Skills")
                facts.skill_groups.append(
                    {
                        "section_id": section_id,
                        "group_id": str(group.get("id") or ""),
                        "label": label,
                        "values": values,
                        "visible": bool(visible),
                    }
                )
                for value in values:
                    lowered = value.lower()
                    if lowered not in seen_skills:
                        seen_skills.add(lowered)
                        facts.skills.append(value)
                if preset != "skills" and "cert" in preset:
                    facts.certifications.extend(values)
            for group in facts.skill_groups:
                text_parts.extend(group["values"])

        elif shape == "entries":
            for item in data.get("items") or []:
                if not isinstance(item, dict):
                    continue
                date_range = item.get("dateRange") if isinstance(item.get("dateRange"), dict) else {}
                blocks = richtext_blocks(item.get("body"))
                entry = {
                    "section_id": section_id,
                    "section_title": section_title,
                    "preset": preset,
                    "item_id": str(item.get("id") or ""),
                    "title": str(item.get("title") or ""),
                    "subtitle": str(item.get("subtitle") or ""),
                    "location": str(item.get("location") or ""),
                    "start": date_range.get("start") if isinstance(date_range, dict) else None,
                    "end": date_range.get("end") if isinstance(date_range, dict) else None,
                    "current": bool(date_range.get("current")) if isinstance(date_range, dict) else False,
                    "blocks": blocks,
                    "visible": bool(visible),
                    "text": " ".join(
                        part
                        for part in [
                            str(item.get("title") or ""),
                            str(item.get("subtitle") or ""),
                            str(item.get("location") or ""),
                            *blocks,
                        ]
                        if part
                    ),
                }
                facts.entries.append(entry)
                text_parts.append(entry["text"])

        elif shape == "bullets":
            for item in data.get("items") or []:
                if not isinstance(item, dict):
                    continue
                blocks = richtext_blocks(item.get("text"))
                for block in blocks:
                    facts.bullet_items.append(
                        {
                            "section_id": section_id,
                            "section_title": section_title,
                            "preset": preset,
                            "item_id": str(item.get("id") or ""),
                            "text": block,
                            "visible": bool(visible),
                        }
                    )
                    text_parts.append(block)

        elif shape == "richtext":
            for block in richtext_blocks(data.get("body")):
                facts.richtext_items.append(
                    {
                        "section_id": section_id,
                        "section_title": section_title,
                        "preset": preset,
                        "text": block,
                        "visible": bool(visible),
                    }
                )
                text_parts.append(block)

    for entry in facts.entries:
        if "cert" in entry["preset"] or "cert" in entry["section_title"].lower():
            if entry["title"]:
                facts.certifications.append(entry["title"])

    full_text = "\n".join(part for part in text_parts if part)
    facts.all_text = full_text
    seen_degrees: set[str] = set()
    for match in _DEGREE_RE.finditer(full_text):
        value = match.group(0).strip(" ,;.")
        key = value.lower()
        if key and key not in seen_degrees:
            seen_degrees.add(key)
            facts.degrees.append(value)
    return facts


def new_section_id() -> str:
    return str(uuid4())
