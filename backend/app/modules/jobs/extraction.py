"""Deterministic, pure job-description extraction.

Every emitted skill, keyword, line, and summary is grounded in the supplied job
description text. Nothing in this module performs network calls or touches the
database; optional LLM enhancement lives in `services.py`.
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, field

from app.core.skills_taxonomy import extract_skills_from_text
from app.modules.jobs.models import WorkArrangement

_MAX_LIST_ITEMS = 20
_MAX_LINE_CHARS = 500
_MAX_KEYWORDS = 40

_BULLET_PREFIX_RE = re.compile(r"^\s*(?:[-*•◦▪‣]|\d+[.)])\s+")
_HEADING_BULLET_RE = re.compile(r"^\s*(?:[-*•◦▪‣]|\d+[.)])\s+")

_PREFERRED_RE = re.compile(
    r"\b(?:preferred|nice[\s-]+to[\s-]+have|bonus|pluses?|desired|good[\s-]+to[\s-]+have|a\s+plus)\b",
    re.IGNORECASE,
)
_RESPONSIBILITIES_RE = re.compile(
    r"\b(?:responsibilit(?:y|ies)|what\s+you['’]?ll\s+do|what\s+you\s+will\s+do|duties|day[\s-]+to[\s-]+day|your\s+impact)\b",
    re.IGNORECASE,
)
_QUALIFICATIONS_RE = re.compile(
    r"\b(?:requirements?|qualifications?|what\s+we['’]?re\s+looking\s+for|what\s+you['’]?ll\s+bring|must[\s-]+have|minimum|basic\s+qualifications?|skills?|who\s+you\s+are|profile)\b",
    re.IGNORECASE,
)
_KNOWN_HEADING_RE = re.compile(
    r"^(?:about\s+(?:us|the\s+role|the\s+company|the\s+team)|responsibilit(?:y|ies)|requirements?|"
    r"qualifications?|what\s+you['’]?ll\s+(?:do|bring)|what\s+we['’]?re\s+looking\s+for|"
    r"must[\s-]+have|preferred(?:\s+qualifications?|\s+skills?)?|nice[\s-]+to[\s-]+have|"
    r"bonus(?:\s+points?)?|pluses?|desired\s+qualifications?|benefits?|perks?|compensation|"
    r"how\s+to\s+apply|job\s+description|role\s+overview|skills(?:\s*&\s*experience)?|"
    r"minimum\s+qualifications?|basic\s+qualifications?|who\s+you\s+are)\s*:?$",
    re.IGNORECASE,
)

_YEARS_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(
        r"\b(\d{1,2})\s*(?:\+|plus)?\s*years?\s+(?:of\s+)?"
        r"(?:(?:professional|relevant|related|industry|hands[- ]on|software|engineering|work|product|technical)\s+)*"
        r"experience\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:minimum(?:\s+of)?|at\s+least|over|more\s+than|no\s+less\s+than)\s+"
        r"(\d{1,2})\s*(?:\+|plus)?\s*years?\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(\d{1,2})\s*(?:-|–|—|to)\s*(\d{1,2})\s*years?\b",
        re.IGNORECASE,
    ),
)

_EDUCATION_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\b(?:Ph\.?\s?D\.?|Doctorate(?:\s+degree)?)\b", re.IGNORECASE),
    re.compile(r"\bMaster(?:'s|’s)?\s+degree\b|\bM\.?S\.?c?\.?\b|\bMBA\b", re.IGNORECASE),
    re.compile(r"\bBachelor(?:'s|’s)?\s+degree\b|\bB\.?S\.?c?\.?\b|\bB\.?A\.?\b", re.IGNORECASE),
    re.compile(r"\bAssociate(?:'s|’s)?\s+degree\b", re.IGNORECASE),
)

_IMPERATIVE_VERBS = (
    "build", "design", "develop", "implement", "maintain", "collaborate", "lead",
    "own", "drive", "analyze", "create", "ship", "optimize", "debug", "deploy",
    "mentor", "write", "scale", "architect", "deliver", "improve", "partner",
)

_ROLE_KEYWORDS = (
    "engineer", "developer", "manager", "designer", "analyst", "lead",
    "architect", "specialist", "consultant", "scientist", "director",
    "coordinator", "administrator", "associate", "intern", "programmer",
    "researcher", "product owner", "scrum master",
)

_GENERIC_COMPANY_WORDS = {
    "us", "our", "the", "this", "a", "an", "home", "work", "remote", "hybrid",
    "office", "team", "company", "role", "position", "job", "you", "we",
}

_STOPWORDS = {
    "a", "about", "above", "across", "add", "after", "all", "also", "an", "and",
    "any", "apply", "are", "as", "at", "be", "been", "being", "benefits",
    "best", "both", "but", "by", "candidate", "can", "company", "compensation",
    "could", "day", "days", "degree", "desired", "do", "each", "email", "equal",
    "excellent", "experience", "experienced", "for", "from", "full", "good",
    "great", "have", "hiring", "how", "ideal", "including", "into", "is", "it",
    "its", "job", "join", "just", "knowledge", "let", "like", "looking", "make",
    "may", "minimum", "more", "must", "need", "new", "nice", "no", "not", "of",
    "offers", "on", "once", "one", "only", "opportunity", "or", "our", "out",
    "over", "own", "part", "people", "please", "plus", "position", "preferred",
    "professional", "qualifications", "qualification", "relevant", "required",
    "requirements", "responsibilities", "role", "salary", "same", "should",
    "skills", "some", "strong", "such", "team", "teams", "than", "that", "the",
    "their", "them", "then", "there", "these", "they", "this", "those", "through",
    "time", "to", "together", "us", "using", "very", "want", "we", "well", "were",
    "what", "when", "where", "which", "while", "who", "will", "with", "within",
    "work", "working", "would", "you", "your", "years", "year", "ability",
    "understanding", "communication", "collaborate", "collaboration", "build",
    "building", "design", "develop", "development", "implement", "maintain",
    "create", "help", "ensure", "including", "etc",
}

_URL_RE = re.compile(r"https?://[^\s<>\"'\)\]]+", re.IGNORECASE)
_WORD_RE = re.compile(r"[A-Za-z][A-Za-z0-9+#./-]*")


@dataclass(frozen=True)
class JobSection:
    heading: str
    body: str
    kind: str  # general | responsibilities | qualifications | preferred | other


@dataclass
class JobExtractionResult:
    required_skills: list[str] = field(default_factory=list)
    preferred_skills: list[str] = field(default_factory=list)
    keywords: list[str] = field(default_factory=list)
    responsibilities: list[str] = field(default_factory=list)
    qualifications: list[str] = field(default_factory=list)
    min_years_experience: float | None = None
    education_requirement: str = ""
    seniority: str = ""
    work_arrangement: str = WorkArrangement.UNKNOWN.value
    employment_type: str = ""
    summary: str = ""
    extraction_method: str = "deterministic"
    llm_provider: str | None = None
    warnings: list[str] = field(default_factory=list)
    analysis_hash: str = ""


def normalize_description(text: str) -> str:
    """Whitespace-normalized description used for stableness hashing."""
    return " ".join((text or "").split())


def description_hash(text: str) -> str:
    """SHA-256 hex digest of the normalized job description."""
    return hashlib.sha256(normalize_description(text).encode("utf-8")).hexdigest()


def _section_kind(heading: str, *, first: bool) -> str:
    if not heading:
        return "general" if first else "other"
    if _PREFERRED_RE.search(heading):
        return "preferred"
    if _RESPONSIBILITIES_RE.search(heading):
        return "responsibilities"
    if _QUALIFICATIONS_RE.search(heading):
        return "qualifications"
    return "other"


def _is_heading(line: str) -> bool:
    if not line or len(line) > 80 or _HEADING_BULLET_RE.match(line):
        return False
    if line.endswith(".") and not line.endswith("..") and not _KNOWN_HEADING_RE.match(line):
        return False
    if line.endswith(":"):
        return True
    return bool(_KNOWN_HEADING_RE.match(line.rstrip(":")))


def split_sections(text: str) -> list[JobSection]:
    """Split a job description into heading-tagged sections."""
    sections: list[JobSection] = []
    heading = ""
    buffer: list[str] = []

    def flush() -> None:
        nonlocal buffer
        body = "\n".join(line.strip() for line in buffer if line.strip())
        if heading or body:
            sections.append(JobSection(heading=heading, body=body, kind=_section_kind(heading, first=not sections)))
        buffer = []

    for raw_line in (text or "").splitlines():
        line = raw_line.strip()
        if _is_heading(line):
            flush()
            heading = line.rstrip(":").strip()
        else:
            buffer.append(raw_line)
    flush()
    return sections


def _clean_lines(body: str, *, require_bullet: bool = False) -> list[str]:
    results: list[str] = []
    seen: set[str] = set()
    for raw_line in (body or "").splitlines():
        stripped = raw_line.strip()
        if not stripped:
            continue
        bullet = bool(_BULLET_PREFIX_RE.match(stripped))
        cleaned = _BULLET_PREFIX_RE.sub("", stripped).strip()
        if not cleaned or cleaned.endswith(":"):
            continue
        if require_bullet and not bullet:
            continue
        if len(cleaned) < 12 and not bullet:
            continue
        if len(cleaned) > _MAX_LINE_CHARS:
            cleaned = cleaned[: _MAX_LINE_CHARS - 3].rstrip() + "..."
        key = cleaned.casefold()
        if key not in seen:
            seen.add(key)
            results.append(cleaned)
    return results[:_MAX_LIST_ITEMS]


def _imperative_lines(body: str) -> list[str]:
    results: list[str] = []
    for raw_line in (body or "").splitlines():
        cleaned = _BULLET_PREFIX_RE.sub("", raw_line.strip()).strip()
        if not cleaned or cleaned.endswith(":") or len(cleaned) < 15 or len(cleaned) > _MAX_LINE_CHARS:
            continue
        first_word = cleaned.split()[0].lower().strip(".,:")
        if first_word in _IMPERATIVE_VERBS:
            results.append(cleaned[:_MAX_LINE_CHARS])
    seen: set[str] = set()
    unique: list[str] = []
    for line in results:
        key = line.casefold()
        if key not in seen:
            seen.add(key)
            unique.append(line)
    return unique[:_MAX_LIST_ITEMS]


def _extract_domain_keywords(text: str, skills: list[str]) -> list[str]:
    """Return canonical skills plus salient domain terms grounded in `text`."""
    ordered: list[str] = []
    seen: set[str] = set()

    def add(term: str) -> None:
        cleaned = " ".join(term.strip().split())
        if not cleaned or len(cleaned) > 80:
            return
        key = cleaned.casefold()
        if key not in seen:
            seen.add(key)
            ordered.append(cleaned)

    for skill in skills:
        add(skill)

    phrases: list[str] = []
    singles: list[str] = []
    for raw_line in (text or "").splitlines():
        line = _BULLET_PREFIX_RE.sub("", raw_line.strip())
        words = _WORD_RE.findall(line)
        lower_words = [w.lower() for w in words]
        for width in (3, 2):
            for idx in range(len(words) - width + 1):
                chunk = words[idx : idx + width]
                lower_chunk = lower_words[idx : idx + width]
                if any(w in _STOPWORDS for w in lower_chunk):
                    continue
                if any(len(w) < 2 for w in chunk):
                    continue
                if not any(len(w) >= 4 for w in chunk):
                    continue
                phrases.append(" ".join(chunk))
        for word, lower in zip(words, lower_words):
            if lower in _STOPWORDS or len(word) < 5 or len(word) > 32:
                continue
            if not word.isalpha():
                continue
            singles.append(word)

    for phrase in phrases:
        if len(ordered) >= _MAX_KEYWORDS:
            break
        add(phrase)
    for word in singles:
        if len(ordered) >= _MAX_KEYWORDS:
            break
        add(word)
    return ordered[:_MAX_KEYWORDS]


def extract_min_years_experience(text: str) -> float | None:
    """Extract the lower bound of a stated years-of-experience requirement."""
    candidates: list[float] = []
    for pattern in _YEARS_PATTERNS:
        for match in pattern.finditer(text or ""):
            tail = text[match.end() : match.end() + 20].lower()
            if re.match(r"\s*(?:old|ago|young|since)\b", tail):
                continue
            try:
                years = float(match.group(1))
            except (IndexError, ValueError):
                continue
            if 0 <= years <= 40:
                candidates.append(years)
    if not candidates:
        return None
    # Prefer the earliest stated requirement in the text.
    earliest = min(
        candidates,
        key=lambda value: next(
            (m.start() for pattern in _YEARS_PATTERNS for m in pattern.finditer(text or "") if float(m.group(1)) == value),
            10**9,
        ),
    )
    return earliest


def extract_education_requirement(text: str) -> str:
    """Return the exact degree phrase mentioned in the posting, or ''."""
    for pattern in _EDUCATION_PATTERNS:
        match = pattern.search(text or "")
        if match:
            return match.group(0).strip()[:255]
    return ""


def detect_work_arrangement(text: str) -> WorkArrangement:
    """Detect remote/hybrid/onsite from JD text, defaulting to unknown."""
    cleaned = re.sub(
        r"\b(?:not|no|non)[-\s]+(?:fully\s+)?(?:remote|hybrid|onsite|on-site)\b",
        " ",
        text or "",
        flags=re.IGNORECASE,
    )
    lower = cleaned.lower()
    if re.search(r"\bhybrid\b", lower):
        return WorkArrangement.HYBRID
    if re.search(r"\b(?:on[\s-]?site|in[\s-]?office|from\s+our\s+office)\b", lower):
        return WorkArrangement.ONSITE
    if re.search(r"\b(?:remote|work\s+from\s+anywhere|distributed\s+team|work\s+from\s+home)\b", lower):
        return WorkArrangement.REMOTE
    return WorkArrangement.UNKNOWN


def detect_employment_type(text: str) -> str:
    """Detect full-time / part-time / contract / internship from JD text."""
    lower = (text or "").lower()
    if re.search(r"\bpart[\s-]time\b", lower):
        return "part-time"
    if re.search(r"\bintern(?:ship)?\b", lower):
        return "internship"
    if re.search(r"\bcontract(?:or|ing)?\b", lower):
        return "contract"
    if re.search(r"\bfull[\s-]time\b", lower):
        return "full-time"
    return ""


def detect_seniority(text: str) -> str:
    """Detect explicit seniority level from JD text."""
    lower = (text or "").lower()
    for label, pattern in (
        ("principal", r"\bprincipal\b"),
        ("staff", r"\bstaff\b"),
        ("intern", r"\bintern(?:ship)?\b"),
        ("lead", r"\blead\b|\bleading\b"),
        ("senior", r"\bsenior\b|\bsr\.?\b"),
        ("mid", r"\bmid[\s-]?level\b|\bintermediate\b"),
        ("junior", r"\bjunior\b|\bjr\.?\b|\bentry[\s-]?level\b"),
    ):
        if re.search(pattern, lower):
            return label
    return ""


def derive_job_title(description: str) -> str:
    """Derive a conservative job title from the first few lines of a JD."""
    lines = [line.strip() for line in (description or "").splitlines() if line.strip()]
    for line in lines[:5]:
        if len(line) > 90:
            continue
        cleaned = re.sub(r"^(?:job\s+title|role|position|hiring)\s*[:\-]\s*", "", line, flags=re.IGNORECASE)
        cleaned = cleaned.strip(" |–—-")
        segments = [seg.strip() for seg in re.split(r"\s*[|—–]\s*|\s+-\s+", cleaned) if seg.strip()]
        for seg in segments:
            low = seg.lower()
            if len(seg) <= 90 and any(re.search(rf"\b{re.escape(word)}\b", low) for word in _ROLE_KEYWORDS):
                return seg[:255]
        if (
            cleaned
            and len(cleaned) <= 60
            and not cleaned.endswith((".", ":"))
            and sum(1 for word in cleaned.split() if word[:1].isupper()) >= 2
            and not _KNOWN_HEADING_RE.match(cleaned)
        ):
            return cleaned[:255]
    return "Untitled role"


def derive_company(description: str) -> str:
    """Extract an explicitly named company from the JD header, never inventing one."""
    head = "\n".join((description or "").splitlines()[:12])[:500]
    patterns = (
        r"\bAbout\s+([A-Z][A-Za-z0-9&.'+-]*(?:\s+[A-Z][A-Za-z0-9&.'+-]*){0,3})",
        r"\bat\s+([A-Z][A-Za-z0-9&.'+-]*(?:\s+[A-Z][A-Za-z0-9&.'+-]*){0,3})",
    )
    for pattern in patterns:
        match = re.search(pattern, head)
        if match:
            candidate = match.group(1).strip(" .,-")
            if candidate.lower() not in _GENERIC_COMPANY_WORDS and len(candidate) >= 2:
                return candidate[:255]
    return ""


def extract_source_url(description: str) -> str | None:
    """Find a clean http(s) reference URL in the description, if any."""
    from app.core.security.tokens import normalize_http_url

    for raw in _URL_RE.findall(description or ""):
        candidate = raw.rstrip(".,;:)]}")
        try:
            return normalize_http_url(candidate)
        except ValueError:
            continue
    return None


def _build_summary(title: str, required_skills: list[str], responsibilities: list[str], qualifications: list[str]) -> str:
    parts: list[str] = []
    focus = title.strip() or "This role"
    if required_skills:
        top = required_skills[:4]
        listed = ", ".join(top[:-1]) + f" and {top[-1]}" if len(top) > 1 else top[0]
        parts.append(f"{focus} emphasizes {listed} based on the posting.")
    else:
        parts.append(f"{focus} posting does not name specific catalog skills.")
    details: list[str] = []
    if responsibilities:
        details.append(f"{len(responsibilities)} listed responsibility lines")
    if qualifications:
        details.append(f"{len(qualifications)} listed qualification lines")
    if details:
        parts.append("The description includes " + " and ".join(details) + ".")
    return " ".join(parts)[:1000]


def extract_job_details(description: str, *, title: str = "") -> JobExtractionResult:
    """Run grounded deterministic extraction over a job description."""
    sections = split_sections(description)
    required_parts = [f"{s.heading}\n{s.body}" for s in sections if s.kind != "preferred"]
    preferred_parts = [f"{s.heading}\n{s.body}" for s in sections if s.kind == "preferred"]
    required_text = "\n".join(required_parts)
    preferred_text = "\n".join(preferred_parts)

    required_skills = extract_skills_from_text(required_text)
    required_set = set(required_skills)
    preferred_skills = [s for s in extract_skills_from_text(preferred_text) if s not in required_set]

    skills_ordered = list(dict.fromkeys((*required_skills, *preferred_skills)))
    keywords = _extract_domain_keywords(description, skills_ordered)

    responsibilities: list[str] = []
    for section in sections:
        if section.kind == "responsibilities":
            responsibilities.extend(_clean_lines(section.body, require_bullet=False))
    if not responsibilities:
        for section in sections:
            if section.kind in {"general", "other"}:
                responsibilities.extend(_imperative_lines(section.body))
    responsibilities = list(dict.fromkeys(responsibilities))[:_MAX_LIST_ITEMS]

    qualifications: list[str] = []
    for section in sections:
        if section.kind == "qualifications":
            qualifications.extend(_clean_lines(section.body, require_bullet=False))
    if not qualifications:
        for section in sections:
            if section.kind == "general":
                for line in _clean_lines(section.body):
                    if re.search(r"\b(?:years?|degree|experience|proficient|skills?)\b", line, re.IGNORECASE):
                        qualifications.append(line)
    qualifications = list(dict.fromkeys(qualifications))[:_MAX_LIST_ITEMS]

    years_text = "\n".join(s.body for s in sections if s.kind in {"qualifications", "general", "other"}) or description
    return JobExtractionResult(
        required_skills=required_skills,
        preferred_skills=preferred_skills,
        keywords=keywords,
        responsibilities=responsibilities,
        qualifications=qualifications,
        min_years_experience=extract_min_years_experience(years_text),
        education_requirement=extract_education_requirement(description),
        seniority=detect_seniority(f"{title}\n{description}"),
        work_arrangement=detect_work_arrangement(description).value,
        employment_type=detect_employment_type(description),
        summary=_build_summary(title, required_skills, responsibilities, qualifications),
        analysis_hash=description_hash(description),
    )
