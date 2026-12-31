"""Anti-fabrication guard for AI-generated text grounded in source evidence."""

from __future__ import annotations

import re

_NUMBER_RE = re.compile(r"\d+(?:,\d{3})*(?:\.\d+)?")
_URL_RE = re.compile(r"https?://[^\s)\]>]+", re.IGNORECASE)
_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def _number_values(text: str) -> list[tuple[str, float]]:
    out: list[tuple[str, float]] = []
    for match in _NUMBER_RE.finditer(text):
        raw = match.group(0)
        normalized = raw.replace(",", "")
        try:
            value = float(normalized)
        except ValueError:
            continue
        out.append((raw, value))
    return out


def verify_no_fabricated_claims(
    source_texts: list[str],
    candidate_text: str,
    *,
    allowed_context_texts: list[str] | None = None,
) -> list[str]:
    """Return a list of suspicious unsupported tokens in `candidate_text`.

    High-precision checks (zero false positives on pure rewording):
    - numeric values (metrics, percentages, money, years, counts) that appear in
      neither the source evidence nor explicitly allowed context text;
    - URLs and email addresses not present in the source evidence.
    An empty list means the candidate passed the grounding checks.
    """
    sources = [text for text in source_texts if text]
    context_texts = [text for text in (allowed_context_texts or []) if text]
    source_pool = " \n ".join(sources + context_texts)

    allowed_numbers = {round(value, 6) for _, value in _number_values(source_pool)}
    violations: list[str] = []

    for raw, value in _number_values(candidate_text):
        if round(value, 6) not in allowed_numbers:
            violations.append(f"unsupported number/metric '{raw}'")

    source_urls = {u.rstrip(".,;").lower() for u in _URL_RE.findall(" \n ".join(sources))}
    for url in _URL_RE.findall(candidate_text):
        if url.rstrip(".,;").lower() not in source_urls:
            violations.append(f"unsupported URL '{url}'")

    source_emails = {e.lower() for e in _EMAIL_RE.findall(" \n ".join(sources))}
    for email in _EMAIL_RE.findall(candidate_text):
        if email.lower() not in source_emails:
            violations.append(f"unsupported email '{email}'")

    # Deduplicate while preserving order.
    seen: set[str] = set()
    unique: list[str] = []
    for item in violations:
        if item not in seen:
            seen.add(item)
            unique.append(item)
    return unique
