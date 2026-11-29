import re
from collections import Counter
from typing import Any

from app.modules.analysis.schemas import AnalysisResponse

STOPWORDS = {
    "about",
    "after",
    "again",
    "also",
    "and",
    "any",
    "are",
    "been",
    "being",
    "between",
    "both",
    "but",
    "can",
    "could",
    "did",
    "does",
    "doing",
    "for",
    "from",
    "had",
    "has",
    "have",
    "having",
    "her",
    "here",
    "hers",
    "him",
    "his",
    "how",
    "into",
    "its",
    "job",
    "just",
    "like",
    "more",
    "most",
    "must",
    "need",
    "new",
    "not",
    "now",
    "our",
    "out",
    "over",
    "own",
    "role",
    "same",
    "she",
    "should",
    "some",
    "such",
    "than",
    "that",
    "the",
    "their",
    "them",
    "then",
    "there",
    "these",
    "they",
    "this",
    "those",
    "through",
    "under",
    "using",
    "very",
    "was",
    "were",
    "what",
    "when",
    "where",
    "which",
    "while",
    "who",
    "will",
    "with",
    "would",
    "you",
    "your",
    "years",
    "team",
    "work",
    "working",
    "company",
    "position",
    "candidate",
    "including",
    "ability",
    "strong",
    "excellent",
    "required",
    "preferred",
    "help",
}

TOKEN_PATTERN = re.compile(r"[a-z][a-z0-9+#.-]{2,}")


def _tokens(text: str) -> list[str]:
    return [
        token.strip(".-")
        for token in TOKEN_PATTERN.findall(text.lower())
        if token.strip(".-") not in STOPWORDS
    ]


def _keywords(job_description: str, limit: int = 20) -> list[str]:
    counts = Counter(_tokens(job_description))
    ordered = sorted(counts, key=lambda word: (-counts[word], word))
    return ordered[:limit]


def _gather_strings(value: Any) -> list[str]:
    if isinstance(value, str):
        return [value]
    if isinstance(value, dict):
        return [item for child in value.values() for item in _gather_strings(child)]
    if isinstance(value, list):
        return [item for child in value for item in _gather_strings(child)]
    return []


def _resume_text(content: Any) -> str:
    return " ".join(_gather_strings(content)).lower()


def _contains_keyword(text: str, keyword: str) -> bool:
    pattern = rf"(?<!\w){re.escape(keyword)}(?!\w)"
    return re.search(pattern, text) is not None


def _section_score(content: dict[str, Any]) -> tuple[int, list[str], list[str]]:
    sections = {
        "summary": bool(str(content.get("summary") or "").strip()),
        "skills": bool(content.get("skills")),
        "experience": bool(content.get("experience")),
        "education": bool(content.get("education")),
    }
    present = [name for name, filled in sections.items() if filled]
    missing = [name for name, filled in sections.items() if not filled]
    return round(100 * len(present) / len(sections)), present, missing


def analyze_resume(content: dict[str, Any], job_description: str) -> AnalysisResponse:
    """Score a resume against a supplied job description with explainable output."""

    keywords = _keywords(job_description)
    resume_text = _resume_text(content)

    matched = [
        keyword for keyword in keywords if _contains_keyword(resume_text, keyword)
    ]
    missing = [keyword for keyword in keywords if keyword not in matched]
    coverage = round(100 * len(matched) / len(keywords)) if keywords else 0

    completeness, present_sections, missing_sections = _section_score(content)
    score = round(0.7 * coverage + 0.3 * completeness) if keywords else 0

    strengths: list[str] = []
    if coverage >= 60:
        strengths.append(
            "Your resume covers most of the keywords found in this job description."
        )
    elif matched:
        strengths.append(
            f"Your resume already mentions {len(matched)} relevant term(s), "
            f"including '{matched[0]}'."
        )
    if present_sections:
        strengths.append(
            "Completed sections: "
            + ", ".join(section.title() for section in present_sections)
            + "."
        )

    suggestions: list[str] = []
    for keyword in missing[:5]:
        suggestions.append(
            f"Add evidence for '{keyword}' in your summary, skills, or "
            "experience if it applies to you."
        )
    if "summary" in missing_sections:
        suggestions.append("Add a short professional summary tailored to this role.")
    if "skills" in missing_sections:
        suggestions.append(
            "List relevant skills so reviewers and keyword filters can find them."
        )
    if "experience" in missing_sections:
        suggestions.append(
            "Add experience entries with role, company, dates, and concrete outcomes."
        )
    if "education" in missing_sections:
        suggestions.append(
            "Add an education entry if it is relevant to this application."
        )

    if not keywords:
        summary = (
            "The job description did not contain enough distinct terms "
            "for a keyword match."
        )
    elif score >= 75:
        summary = (
            "Strong alignment with this job description. "
            "Focus on concrete evidence and outcomes."
        )
    elif score >= 45:
        summary = (
            "Partial alignment. Add missing terms only where you can "
            "support them with real experience."
        )
    else:
        summary = (
            "Limited alignment. Tailor the resume to the role before submitting it."
        )
    suggestions.append("Never add skills or experience you cannot honestly support.")

    return AnalysisResponse(
        score=score,
        keyword_coverage=coverage,
        matched_keywords=matched,
        missing_keywords=missing,
        strengths=strengths,
        suggestions=suggestions,
        summary=summary,
    )
