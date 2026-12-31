"""Pure, explainable deterministic job-to-resume matching.

All scores are derived from resume text and cached job analysis fields. No
network calls, database access, or hiring-probability claims are made here.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Mapping

from app.core.resume_text import extract_resume_facts
from app.core.skills_taxonomy import SKILL_ALIASES, canonicalize_skill_name, skill_mention_count
from app.modules.jobs.schemas import SCORE_DISCLAIMER

MATCH_WEIGHTS: dict[str, float] = {
    "required_skill_coverage": 0.40,
    "preferred_and_keyword_coverage": 0.25,
    "experience_years_alignment": 0.20,
    "resume_section_completeness": 0.15,
}

_WORD_BOUNDARY_CACHE: dict[str, re.Pattern[str]] = {}
_STATED_YEARS_RE = re.compile(
    r"\b(\d{1,2})\+?\s*years?\s+of\s+(?:professional\s+|relevant\s+|related\s+|software\s+|engineering\s+|work\s+)?experience\b",
    re.IGNORECASE,
)
_YEAR_RE = re.compile(r"(19[5-9]\d|20[0-9]\d)")
_MONTH_RE = re.compile(r"(?:19[5-9]\d|20[0-9]\d)[-/](\d{1,2})")


@dataclass
class MatchComputation:
    score: float
    skill_score: float
    keyword_score: float
    experience_score: float
    section_score: float
    matched_required_skills: list[str] = field(default_factory=list)
    missing_required_skills: list[str] = field(default_factory=list)
    matched_preferred_skills: list[str] = field(default_factory=list)
    missing_preferred_skills: list[str] = field(default_factory=list)
    matched_keywords: list[str] = field(default_factory=list)
    missing_keywords: list[str] = field(default_factory=list)
    evidence: list[dict[str, Any]] = field(default_factory=list)
    recommendations: list[str] = field(default_factory=list)
    score_breakdown: list[dict[str, Any]] = field(default_factory=list)


def score_label(score: float) -> str:
    """Return an alignment-framed label (never a hiring chance)."""
    if score >= 75:
        return "Strong alignment"
    if score >= 50:
        return "Moderate alignment"
    if score >= 30:
        return "Developing alignment"
    return "Early-stage alignment"


def _term_in_text(term: str, text: str) -> bool:
    if not term or not text:
        return False
    if term in SKILL_ALIASES:
        return skill_mention_count(text, term) > 0
    key = term.casefold()
    pattern = _WORD_BOUNDARY_CACHE.get(key)
    if pattern is None:
        left = r"(?<![A-Za-z0-9_.])" if term.startswith((".", "#")) else r"(?<![A-Za-z0-9_])"
        right = r"(?![A-Za-z0-9_+#])" if term.endswith(("+", "#")) else r"(?![A-Za-z0-9_])"
        pattern = re.compile(f"{left}{re.escape(term)}{right}", re.IGNORECASE)
        _WORD_BOUNDARY_CACHE[key] = pattern
    return pattern.search(text) is not None


def _parse_year(value: Any, *, end: bool, now_year: int) -> int | None:
    text = str(value or "")
    match = _YEAR_RE.search(text)
    if match is None:
        return None
    year = int(match.group(1))
    if year < 1950 or year > now_year:
        return None
    month_match = _MONTH_RE.search(text)
    month = int(month_match.group(1)) if month_match else (12 if end else 1)
    if not 1 <= month <= 12:
        month = 12 if end else 1
    return year * 12 + month


def estimate_years_experience(content: dict[str, Any]) -> float:
    """Estimate years of experience from date ranges and explicit 'X years' phrases."""
    facts = extract_resume_facts(content)
    now = datetime.now()
    now_year = now.year
    intervals: list[tuple[int, int]] = []
    for entry in facts.entries:
        start = _parse_year(entry.get("start"), end=False, now_year=now_year)
        if start is None:
            continue
        if entry.get("current"):
            end = now.year * 12 + now.month
        else:
            end = _parse_year(entry.get("end"), end=True, now_year=now_year)
        if end is None:
            end = start + 11
        if end >= start:
            intervals.append((start, end))

    merged_months = 0
    current_start: int | None = None
    current_end: int | None = None
    for start, end in sorted(intervals):
        if current_start is None:
            current_start, current_end = start, end
        elif start <= current_end + 1:  # type: ignore[operator]
            current_end = max(current_end, end)  # type: ignore[arg-type]
        else:
            merged_months += current_end - current_start + 1  # type: ignore[operator]
            current_start, current_end = start, end
    if current_start is not None and current_end is not None:
        merged_months += current_end - current_start + 1
    union_years = merged_months / 12.0

    stated_years = 0.0
    for match in _STATED_YEARS_RE.finditer(facts.all_text):
        try:
            value = float(match.group(1))
        except ValueError:
            continue
        if 0 <= value <= 50:
            stated_years = max(stated_years, value)

    return round(min(50.0, max(union_years, stated_years)), 1)


def _snippet_sources(content: dict[str, Any]) -> list[dict[str, Any]]:
    """Build transcript-sourced (section_title, section_id, snippet) candidates."""
    facts = extract_resume_facts(content)
    sources: list[dict[str, Any]] = []
    for section in facts.sections if isinstance(facts.sections, list) else []:  # pragma: no cover - defensive
        del section

    # Header fields contribute verbatim strings to facts.all_text.
    for section in content.get("sections") or []:
        if not isinstance(section, dict):
            continue
        section_id = str(section.get("id") or "")
        section_title = str(section.get("title") or "Section")
        data = section.get("data") if isinstance(section.get("data"), dict) else {}
        shape = section.get("shape")

        if shape == "header":
            for key in ("fullName", "headline", "location"):
                value = str(data.get(key) or "").strip()
                if value:
                    sources.append(
                        {"section_title": section_title, "section_id": section_id or None, "snippet": value[:240]}
                    )
            for link in data.get("links") or []:
                if isinstance(link, dict) and link.get("label"):
                    sources.append(
                        {
                            "section_title": section_title,
                            "section_id": section_id or None,
                            "snippet": str(link["label"])[:240],
                        }
                    )

        elif shape == "grouped":
            for group in data.get("groups") or []:
                if not isinstance(group, dict):
                    continue
                for value in group.get("values") or []:
                    text = str(value).strip()
                    if text:
                        sources.append(
                            {"section_title": section_title, "section_id": section_id or None, "snippet": text[:240]}
                        )

        elif shape == "entries":
            for item in data.get("items") or []:
                if not isinstance(item, dict):
                    continue
                for key in ("title", "subtitle", "location"):
                    value = str(item.get(key) or "").strip()
                    if value:
                        sources.append(
                            {"section_title": section_title, "section_id": section_id or None, "snippet": value[:240]}
                        )
                for block in __import__("app.core.resume_text", fromlist=["richtext_blocks"]).richtext_blocks(item.get("body")):
                    if block:
                        sources.append(
                            {"section_title": section_title, "section_id": section_id or None, "snippet": block[:240]}
                        )

        elif shape == "bullets":
            for item in data.get("items") or []:
                if not isinstance(item, dict):
                    continue
                from app.core.resume_text import richtext_blocks

                for block in richtext_blocks(item.get("text")):
                    if block:
                        sources.append(
                            {"section_title": section_title, "section_id": section_id or None, "snippet": block[:240]}
                        )

        elif shape == "richtext":
            from app.core.resume_text import richtext_blocks

            for block in richtext_blocks(data.get("body")):
                if block:
                    sources.append(
                        {"section_title": section_title, "section_id": section_id or None, "snippet": block[:240]}
                    )

    del facts
    return sources


def _find_evidence(term: str, kind: str, sources: list[dict[str, Any]]) -> dict[str, Any] | None:
    for source in sources:
        if _term_in_text(term, source["snippet"]):
            return {"term": term, "kind": kind, **source}
    return None


def _section_completeness(facts: Any) -> tuple[float, list[str]]:
    checks: list[tuple[str, bool]] = [
        ("Header/contact details (name and email)", bool(facts.full_name and facts.email)),
        (
            "Experience entries or bullet items",
            bool(any(entry.get("text") for entry in facts.entries) or facts.bullet_items),
        ),
        ("Skills section", bool(facts.skills)),
        (
            "Education, certifications, or summary",
            bool(facts.degrees or facts.certifications or facts.richtext_items),
        ),
    ]
    score = sum(25 for _, ok in checks if ok)
    missing = [label for label, ok in checks if not ok]
    return float(score), missing


def compute_match(content: dict[str, Any], analysis: Mapping[str, Any]) -> MatchComputation:
    """Compute every stored match field from resume content and job analysis."""
    facts = extract_resume_facts(content)
    candidate_skills = set(extract_resume_facts_all_skills(facts))
    all_text = facts.all_text

    required = [str(item) for item in (analysis.get("required_skills") or [])]
    preferred = [str(item) for item in (analysis.get("preferred_skills") or [])]
    all_keywords = [str(item) for item in (analysis.get("keywords") or [])]
    non_skill_keywords = [
        keyword
        for keyword in all_keywords
        if keyword not in required and keyword not in preferred
    ]

    def skill_matched(term: str) -> bool:
        canonical = canonicalize_skill_name(term)
        return canonical in candidate_skills or _term_in_text(term, all_text)

    matched_required = [term for term in required if skill_matched(term)]
    missing_required = [term for term in required if not skill_matched(term)]
    matched_preferred = [term for term in preferred if skill_matched(term)]
    missing_preferred = [term for term in preferred if not skill_matched(term)]
    matched_keywords = [term for term in non_skill_keywords if _term_in_text(term, all_text)]
    missing_keywords = [term for term in non_skill_keywords if not _term_in_text(term, all_text)]

    # Component 1: required skill coverage (0.40).
    if required:
        skill_score = round(len(matched_required) / len(required) * 100, 2)
        skill_explanation = (
            f"{len(matched_required)} of {len(required)} required skills evidenced in the resume "
            f"(coverage = matched / required * 100 = {skill_score:.1f}); weight {MATCH_WEIGHTS['required_skill_coverage']:.2f}."
        )
    else:
        skill_score = 100.0
        skill_explanation = (
            f"No explicit required skills listed in JD. Neutral coverage {skill_score:.1f}; "
            f"weight {MATCH_WEIGHTS['required_skill_coverage']:.2f}."
        )

    # Component 2: preferred skill + non-skill keyword coverage (0.25).
    keyword_explanation_parts: list[str] = []
    keyword_weight = 1.0
    if preferred:
        preferred_coverage = len(matched_preferred) / len(preferred) * 100
        keyword_weight = 0.5
        keyword_explanation_parts.append(
            f"preferred skills {len(matched_preferred)}/{len(preferred)} = {preferred_coverage:.1f} (50% of component)"
        )
    else:
        keyword_explanation_parts.append("no preferred skills listed (weight redistributed to keywords)")
    if non_skill_keywords:
        keyword_coverage = len(matched_keywords) / len(non_skill_keywords) * 100
        share = "50%" if preferred else "100%"
        keyword_explanation_parts.append(
            f"non-skill keywords {len(matched_keywords)}/{len(non_skill_keywords)} = {keyword_coverage:.1f} ({share} of component)"
        )
        if preferred:
            keyword_score = round(0.5 * preferred_coverage + 0.5 * keyword_coverage, 2)
        else:
            keyword_score = round(keyword_coverage, 2)
    else:
        if preferred:
            keyword_score = round(preferred_coverage if preferred else 100.0, 2)
            keyword_explanation_parts.append("no non-skill keywords listed (weight redistributed to preferred skills)")
        else:
            keyword_score = 100.0
            keyword_explanation_parts.append("no preferred skills or non-skill keywords listed; neutral 100.0")
    keyword_explanation = (
        "; ".join(keyword_explanation_parts) + f"; weight {MATCH_WEIGHTS['preferred_and_keyword_coverage']:.2f}."
    )
    del keyword_weight

    # Component 3: minimum years alignment (0.20).
    min_years = analysis.get("min_years_experience")
    candidate_years = estimate_years_experience(content)
    if min_years is None:
        experience_score = 100.0
        experience_explanation = (
            "Role does not state a minimum years requirement. Neutral 100.0; "
            f"weight {MATCH_WEIGHTS['experience_years_alignment']:.2f}."
        )
    else:
        required_years = float(min_years)
        if required_years <= 0:
            experience_score = 100.0
        else:
            experience_score = round(min(100.0, candidate_years / required_years * 100), 2)
        experience_explanation = (
            f"Estimated {candidate_years:g} years in resume vs {required_years:g} years required "
            f"(min(100, estimated / required * 100) = {experience_score:.1f}); "
            f"weight {MATCH_WEIGHTS['experience_years_alignment']:.2f}."
        )

    # Component 4: section completeness (0.15).
    section_score, missing_sections = _section_completeness(facts)
    section_explanation = (
        "Four equal 25-point checks (header/contact, experience, skills, education/certification or summary); "
        f"present checks = {int(section_score // 25)}/4; weight {MATCH_WEIGHTS['resume_section_completeness']:.2f}."
    )

    score = round(
        MATCH_WEIGHTS["required_skill_coverage"] * skill_score
        + MATCH_WEIGHTS["preferred_and_keyword_coverage"] * keyword_score
        + MATCH_WEIGHTS["experience_years_alignment"] * experience_score
        + MATCH_WEIGHTS["resume_section_completeness"] * section_score,
        1,
    )
    breakdown = [
        {
            "name": "required_skill_coverage",
            "weight": MATCH_WEIGHTS["required_skill_coverage"],
            "raw_score": skill_score,
            "weighted_points": round(MATCH_WEIGHTS["required_skill_coverage"] * skill_score, 2),
            "explanation": skill_explanation,
        },
        {
            "name": "preferred_and_keyword_coverage",
            "weight": MATCH_WEIGHTS["preferred_and_keyword_coverage"],
            "raw_score": keyword_score,
            "weighted_points": round(MATCH_WEIGHTS["preferred_and_keyword_coverage"] * keyword_score, 2),
            "explanation": keyword_explanation,
        },
        {
            "name": "experience_years_alignment",
            "weight": MATCH_WEIGHTS["experience_years_alignment"],
            "raw_score": experience_score,
            "weighted_points": round(MATCH_WEIGHTS["experience_years_alignment"] * experience_score, 2),
            "explanation": experience_explanation,
        },
        {
            "name": "resume_section_completeness",
            "weight": MATCH_WEIGHTS["resume_section_completeness"],
            "raw_score": section_score,
            "weighted_points": round(MATCH_WEIGHTS["resume_section_completeness"] * section_score, 2),
            "explanation": section_explanation,
        },
    ]

    sources = _snippet_sources(content)
    evidence: list[dict[str, Any]] = []
    seen_evidence: set[tuple[str, str]] = set()
    for term in matched_required:
        item = _find_evidence(term, "required_skill", sources)
        if item and (term, "required_skill") not in seen_evidence:
            evidence.append(item)
            seen_evidence.add((term, "required_skill"))
    for term in matched_preferred:
        item = _find_evidence(term, "preferred_skill", sources)
        if item and (term, "preferred_skill") not in seen_evidence:
            evidence.append(item)
            seen_evidence.add((term, "preferred_skill"))
    for term in matched_keywords:
        item = _find_evidence(term, "keyword", sources)
        if item and (term, "keyword") not in seen_evidence:
            evidence.append(item)
            seen_evidence.add((term, "keyword"))

    listed_skills = {canonicalize_skill_name(skill) for skill in facts.skills}
    recommendations: list[str] = []
    for term in missing_required:
        recommendations.append(
            f"Missing required skill: {term}. Only add it to your resume if you have genuine experience with it; "
            "otherwise consider building it."
        )
    for term in missing_preferred:
        recommendations.append(
            f"Missing preferred skill: {term}. Include it only if you can substantiate it with real experience."
        )
    for term in matched_keywords:
        canonical = canonicalize_skill_name(term)
        if canonical not in listed_skills and term not in facts.skills:
            recommendations.append(
                f"{term} appears in your experience but is missing from your Skills section; "
                "consider adding it there if accurate."
            )
    for term in missing_keywords[:3]:
        recommendations.append(
            f"Keyword '{term}' from the posting is not present in your resume; "
            "address it only if it reflects your actual background."
        )
    for missing_section in missing_sections:
        recommendations.append(
            f"Consider completing your {missing_section.lower()} to make your alignment easier to verify."
        )
    recommendations = list(dict.fromkeys(recommendations))[:12]

    return MatchComputation(
        score=score,
        skill_score=skill_score,
        keyword_score=keyword_score,
        experience_score=experience_score,
        section_score=section_score,
        matched_required_skills=matched_required,
        missing_required_skills=missing_required,
        matched_preferred_skills=matched_preferred,
        missing_preferred_skills=missing_preferred,
        matched_keywords=matched_keywords,
        missing_keywords=missing_keywords,
        evidence=evidence,
        recommendations=recommendations,
        score_breakdown=breakdown,
    )


def extract_resume_facts_all_skills(facts: Any) -> list[str]:
    """Union canonical catalog skills from all resume text and listed skill values."""
    from app.core.skills_taxonomy import extract_skills_from_text

    result: list[str] = list(extract_skills_from_text(facts.all_text))
    seen = set(result)
    for raw in facts.skills:
        canonical = canonicalize_skill_name(raw)
        if canonical and canonical not in seen:
            seen.add(canonical)
            result.append(canonical)
    return result


__all__ = ["MATCH_WEIGHTS", "SCORE_DISCLAIMER", "MatchComputation", "compute_match", "estimate_years_experience", "score_label"]
