"""Deterministic, offline structural and line-level diff for resume versions."""

from __future__ import annotations

import copy
import difflib
import json
from typing import Any

from app.core.resume_text import inline_text, richtext_blocks
from app.modules.versions.hashing import canonical_json_dumps

_ADD = "added"
_REMOVE = "removed"
_UNCHANGED = "unchanged"


def _clean(value: Any) -> str:
    return str(value).strip() if value is not None else ""


def section_text_lines(section: dict[str, Any]) -> list[str]:
    """Extract human-readable text lines from one canonical resume section."""

    if not isinstance(section, dict):
        return []

    shape = str(section.get("shape") or "")
    data = section.get("data") if isinstance(section.get("data"), dict) else {}
    lines: list[str] = []

    if shape == "header":
        for key in ("fullName", "headline", "email", "phone", "location"):
            line = _clean(data.get(key))
            if line:
                lines.append(line)
        for link in data.get("links") or []:
            if not isinstance(link, dict):
                continue
            label = _clean(link.get("label"))
            url = _clean(link.get("url"))
            combined = f"{label}: {url}" if label and url else (label or url)
            if combined:
                lines.append(combined)

    elif shape == "richtext":
        lines.extend(richtext_blocks(data.get("body")))

    elif shape == "entries":
        for item in data.get("items") or []:
            if not isinstance(item, dict):
                continue
            parts = [_clean(item.get(key)) for key in ("title", "subtitle", "location")]
            date_range = item.get("dateRange")
            if isinstance(date_range, dict):
                start = _clean(date_range.get("start"))
                end = "Present" if date_range.get("current") else _clean(date_range.get("end"))
                date_text = f"{start} - {end}".strip(" -")
                if date_text:
                    parts.append(date_text)
            lines.extend(part for part in parts if part)
            lines.extend(richtext_blocks(item.get("body")))

    elif shape == "bullets":
        for item in data.get("items") or []:
            if not isinstance(item, dict):
                continue
            line = inline_text(item.get("text")).strip()
            if line:
                lines.append(line)

    elif shape == "grouped":
        for group in data.get("groups") or []:
            if not isinstance(group, dict):
                continue
            label = _clean(group.get("label")) or "Skills"
            values = [_clean(value) for value in (group.get("values") or []) if _clean(value)]
            if values:
                lines.append(f"{label}: {', '.join(values)}")

    return [line for line in lines if line]


def line_diff(before: list[str], after: list[str]) -> list[dict[str, str]]:
    """Produce an ordered line-level diff using ``difflib.SequenceMatcher``."""

    matcher = difflib.SequenceMatcher(None, before, after, autojunk=False)
    result: list[dict[str, str]] = []
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            result.extend({"type": _UNCHANGED, "text": line} for line in before[i1:i2])
        elif tag == "delete":
            result.extend({"type": _REMOVE, "text": line} for line in before[i1:i2])
        elif tag == "insert":
            result.extend({"type": _ADD, "text": line} for line in after[j1:j2])
        elif tag == "replace":
            result.extend({"type": _REMOVE, "text": line} for line in before[i1:i2])
            result.extend({"type": _ADD, "text": line} for line in after[j1:j2])
    return result


def _section_key(section: dict[str, Any], fallback_counts: dict[str, int]) -> str:
    section_id = _clean(section.get("id"))
    if section_id:
        return f"id:{section_id}"
    shape = _clean(section.get("shape"))
    title = _clean(section.get("title"))
    base = f"fallback:{shape}:{title}"
    occurrence = fallback_counts.get(base, 0) + 1
    fallback_counts[base] = occurrence
    return f"{base}:{occurrence}"


def _index_sections(content: dict[str, Any]) -> dict[str, dict[str, Any]]:
    sections = content.get("sections")
    if not isinstance(sections, list):
        return {}
    fallback_counts: dict[str, int] = {}
    indexed: dict[str, dict[str, Any]] = {}
    for section in sections:
        if isinstance(section, dict):
            indexed[_section_key(section, fallback_counts)] = section
    return indexed


def _ordered_section_keys(content: dict[str, Any]) -> list[str]:
    sections = content.get("sections")
    if not isinstance(sections, list):
        return []
    fallback_counts: dict[str, int] = {}
    return [_section_key(section, fallback_counts) for section in sections if isinstance(section, dict)]


def _template_label(template: Any) -> str:
    if isinstance(template, dict) and isinstance(template.get("id"), str):
        return template["id"]
    return canonical_json_dumps(template)


def _section_summary(change_type: str, before_text: list[str], after_text: list[str], diff: list[dict[str, str]]) -> str:
    if change_type == _ADD:
        return f"Added section ({len(after_text)} text lines)"
    if change_type == _REMOVE:
        return f"Removed section ({len(before_text)} text lines)"
    if change_type == _UNCHANGED:
        return "No changes"
    additions = sum(1 for entry in diff if entry["type"] == _ADD)
    removals = sum(1 for entry in diff if entry["type"] == _REMOVE)
    if additions or removals:
        return f"{additions} line(s) added, {removals} line(s) removed"
    return "Section metadata or formatting changed"


def compare_documents(
    base_title: str,
    base_content: dict[str, Any],
    target_title: str,
    target_content: dict[str, Any],
    *,
    include_unchanged: bool = False,
) -> dict[str, Any]:
    """Compare two canonical resume states into a ``VersionCompareResponse`` dict.

    Sections are matched by ``id`` (falling back to shape/title+occurrence when
    ``id`` is absent). Order changes alone do not mark an unchanged section as
    modified. Text diffs are computed line-by-line on extracted readable text.
    """

    base_content = base_content if isinstance(base_content, dict) else {}
    target_content = target_content if isinstance(target_content, dict) else {}
    base_sections = _index_sections(base_content)
    target_sections = _index_sections(target_content)

    counts = {
        _ADD: 0,
        _REMOVE: 0,
        "modified": 0,
        _UNCHANGED: 0,
    }
    text_additions = 0
    text_removals = 0
    section_changes: list[dict[str, Any]] = []

    ordered_keys = list(dict.fromkeys([*_ordered_section_keys(base_content), *_ordered_section_keys(target_content)]))

    for key in ordered_keys:
        before_section = base_sections.get(key)
        after_section = target_sections.get(key)
        reference = after_section if after_section is not None else before_section
        assert reference is not None

        if before_section is None:
            change_type = _ADD
            before_text: list[str] = []
            after_text = section_text_lines(after_section)
            diff = [{"type": _ADD, "text": line} for line in after_text]
        elif after_section is None:
            change_type = _REMOVE
            before_text = section_text_lines(before_section)
            after_text = []
            diff = [{"type": _REMOVE, "text": line} for line in before_text]
        else:
            before_text = section_text_lines(before_section)
            after_text = section_text_lines(after_section)
            if json.dumps(before_section, sort_keys=True) == json.dumps(after_section, sort_keys=True):
                change_type = _UNCHANGED
                diff = line_diff(before_text, after_text)
            else:
                change_type = "modified"
                diff = line_diff(before_text, after_text)

        additions = sum(1 for entry in diff if entry["type"] == _ADD)
        removals = sum(1 for entry in diff if entry["type"] == _REMOVE)
        text_additions += additions
        text_removals += removals
        counts[change_type] += 1

        if change_type == _UNCHANGED and not include_unchanged:
            continue

        section_changes.append(
            {
                "section_id": _clean(reference.get("id")),
                "title": _clean(reference.get("title")),
                "shape": _clean(reference.get("shape")),
                "change_type": change_type,
                "summary": _section_summary(change_type, before_text, after_text, diff),
                "before_text": copy.deepcopy(before_text),
                "after_text": copy.deepcopy(after_text),
                "text_diff": copy.deepcopy(diff),
            }
        )

    title_changed = base_title != target_title
    base_template = base_content.get("template")
    target_template = target_content.get("template")
    template_changed = canonical_json_dumps(base_template) != canonical_json_dumps(target_template)

    return {
        "summary": {
            "added_sections": counts[_ADD],
            "removed_sections": counts[_REMOVE],
            "modified_sections": counts["modified"],
            "unchanged_sections": counts[_UNCHANGED],
            "text_additions": text_additions,
            "text_removals": text_removals,
            "title_changed": title_changed,
            "template_changed": template_changed,
        },
        "title_change": {"before": base_title, "after": target_title} if title_changed else None,
        "template_change": (
            {"before": _template_label(base_template), "after": _template_label(target_template)}
            if template_changed
            else None
        ),
        "section_changes": section_changes,
    }
