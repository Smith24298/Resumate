"""Unit tests for deterministic resume version diffing."""

from __future__ import annotations

from app.modules.versions.diff import compare_documents, line_diff, section_text_lines


def _doc(title: str = "Base", template: str = "classic", sections: list[dict] | None = None) -> dict:
    return {
        "schemaVersion": 1,
        "meta": {"title": title},
        "template": {"id": template, "options": {"fontSize": 10, "margin": "normal", "accent": "#176F62"}},
        "sections": sections or [],
    }


def _richtext(text: str) -> dict:
    return {
        "type": "doc",
        "content": [{"type": "paragraph", "content": [{"type": "text", "text": text}]}],
    }


def _header() -> dict:
    return {
        "id": "hdr",
        "preset": "personal-info",
        "shape": "header",
        "title": "Personal Info",
        "data": {
            "fullName": "Jane Doe",
            "headline": "Backend Engineer",
            "email": "jane@example.com",
            "phone": "+1 555 000 1111",
            "location": "Toronto, CA",
            "links": [{"id": "l1", "label": "GitHub", "url": "https://github.com/jane"}],
        },
    }


def _summary(text: str = "Built reliable systems.") -> dict:
    return {
        "id": "sum",
        "preset": "summary",
        "shape": "richtext",
        "title": "Summary",
        "data": {"body": _richtext(text)},
    }


def _experience(bullet: str = "Improved latency 50%") -> dict:
    return {
        "id": "exp",
        "preset": "experience",
        "shape": "entries",
        "title": "Experience",
        "data": {
            "items": [
                {
                    "id": "e1",
                    "title": "Engineer",
                    "subtitle": "Acme",
                    "location": "Remote",
                    "dateRange": {"start": "2021", "end": None, "current": True},
                    "body": {
                        "type": "doc",
                        "content": [
                            {
                                "type": "bulletList",
                                "content": [
                                    {
                                        "type": "listItem",
                                        "content": [
                                            {"type": "paragraph", "content": [{"type": "text", "text": bullet}]}
                                        ],
                                    }
                                ],
                            }
                        ],
                    },
                }
            ]
        },
    }


def _skills(values: list[str] | None = None) -> dict:
    return {
        "id": "sk",
        "preset": "skills",
        "shape": "grouped",
        "title": "Skills",
        "data": {"groups": [{"id": "g1", "label": "Languages", "values": values or ["Python", "TypeScript"]}]},
    }


def test_section_text_lines_header():
    assert section_text_lines(_header()) == [
        "Jane Doe",
        "Backend Engineer",
        "jane@example.com",
        "+1 555 000 1111",
        "Toronto, CA",
        "GitHub: https://github.com/jane",
    ]


def test_section_text_lines_richtext():
    assert section_text_lines(_summary()) == ["Built reliable systems."]


def test_section_text_lines_entries():
    assert section_text_lines(_experience()) == [
        "Engineer",
        "Acme",
        "Remote",
        "2021 - Present",
        "Improved latency 50%",
    ]


def test_section_text_lines_bullets():
    section = {
        "id": "bul",
        "preset": "highlights",
        "shape": "bullets",
        "title": "Highlights",
        "data": {
            "items": [
                {"id": "b1", "text": _richtext("Shipped version control")},
                {"id": "b2", "text": _richtext("Cut build time 30%")},
            ]
        },
    }
    assert section_text_lines(section) == ["Shipped version control", "Cut build time 30%"]


def test_section_text_lines_grouped():
    assert section_text_lines(_skills()) == ["Languages: Python, TypeScript"]


def test_section_text_lines_ignores_malformed_data():
    assert section_text_lines({"id": "x", "shape": "entries", "data": {"items": [None, "bad"]}}) == []
    assert section_text_lines({}) == []


def test_line_diff_covers_equal_insert_delete_and_replace():
    assert line_diff(["a", "b"], ["a", "b"]) == [
        {"type": "unchanged", "text": "a"},
        {"type": "unchanged", "text": "b"},
    ]
    assert line_diff(["a", "b"], ["a", "new", "b"]) == [
        {"type": "unchanged", "text": "a"},
        {"type": "added", "text": "new"},
        {"type": "unchanged", "text": "b"},
    ]
    assert line_diff(["a", "old", "b"], ["a", "b"]) == [
        {"type": "unchanged", "text": "a"},
        {"type": "removed", "text": "old"},
        {"type": "unchanged", "text": "b"},
    ]
    assert line_diff(["old"], ["new"]) == [
        {"type": "removed", "text": "old"},
        {"type": "added", "text": "new"},
    ]


def test_compare_documents_equal_states():
    doc = _doc(sections=[_header(), _summary(), _experience(), _skills()])
    result = compare_documents("My Resume", doc, "My Resume", doc)
    assert result["summary"] == {
        "added_sections": 0,
        "removed_sections": 0,
        "modified_sections": 0,
        "unchanged_sections": 4,
        "text_additions": 0,
        "text_removals": 0,
        "title_changed": False,
        "template_changed": False,
    }
    assert result["section_changes"] == []
    assert result["title_change"] is None
    assert result["template_change"] is None

    all_sections = compare_documents("My Resume", doc, "My Resume", doc, include_unchanged=True)
    assert len(all_sections["section_changes"]) == 4
    assert all(change["change_type"] == "unchanged" for change in all_sections["section_changes"])


def test_compare_documents_added_and_removed_sections():
    base = _doc(sections=[_header(), _skills()])
    target = _doc(sections=[_header(), _summary()])
    result = compare_documents("Base", base, "Base", target, include_unchanged=True)
    assert result["summary"]["added_sections"] == 1
    assert result["summary"]["removed_sections"] == 1
    assert result["summary"]["unchanged_sections"] == 1
    assert {c["section_id"]: c["change_type"] for c in result["section_changes"]} == {
        "hdr": "unchanged",
        "sk": "removed",
        "sum": "added",
    }
    assert result["summary"]["text_additions"] == 1
    assert result["summary"]["text_removals"] == 1


def test_compare_documents_modified_section_text_diff():
    base = _doc(sections=[_header(), _experience("Improved latency 50%")])
    target = _doc(sections=[_header(), _experience("Improved latency 70% and throughput 20%")])
    result = compare_documents("Base", base, "Base", target)
    assert result["summary"]["modified_sections"] == 1
    assert result["summary"]["text_additions"] == 1
    assert result["summary"]["text_removals"] == 1
    change = result["section_changes"][0]
    assert change["change_type"] == "modified"
    assert {"type": "removed", "text": "Improved latency 50%"} in change["text_diff"]
    assert {"type": "added", "text": "Improved latency 70% and throughput 20%"} in change["text_diff"]
    assert "1 line(s) added, 1 line(s) removed" == change["summary"]


def test_compare_documents_title_and_template_changes():
    base = _doc(title="Old Title", template="classic", sections=[_summary()])
    target = _doc(title="New Title", template="professional", sections=[_summary()])
    result = compare_documents("Old Title", base, "New Title", target)
    assert result["summary"]["title_changed"] is True
    assert result["summary"]["template_changed"] is True
    assert result["title_change"] == {"before": "Old Title", "after": "New Title"}
    assert result["template_change"] == {"before": "classic", "after": "professional"}


def test_compare_documents_reordered_sections_are_unchanged():
    base = _doc(sections=[_header(), _summary(), _skills()])
    target = _doc(sections=[_skills(), _header(), _summary()])
    result = compare_documents("Base", base, "Base", target, include_unchanged=True)
    assert result["summary"]["unchanged_sections"] == 3
    assert result["summary"]["modified_sections"] == 0
    assert len(result["section_changes"]) == 3


def test_compare_documents_missing_ids_fallback_matching():
    base_sec = {"shape": "richtext", "title": "Summary", "data": {"body": _richtext("Old text")}}
    target_sec = {"shape": "richtext", "title": "Summary", "data": {"body": _richtext("New text")}}
    result = compare_documents("Base", _doc(sections=[base_sec]), "Base", _doc(sections=[target_sec]))
    assert result["summary"]["modified_sections"] == 1
    assert result["section_changes"][0]["section_id"] == ""
    assert result["section_changes"][0]["title"] == "Summary"
    assert result["summary"]["text_additions"] == 1
    assert result["summary"]["text_removals"] == 1


def test_compare_documents_is_deterministic():
    base = _doc(sections=[_header(), _experience(), _skills()])
    target = _doc(title="Updated", sections=[_header(), _experience("New bullet"), _skills(["Python"])])
    assert compare_documents("Base", base, "Updated", target) == compare_documents("Base", base, "Updated", target)
