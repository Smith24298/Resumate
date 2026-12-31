"""Offline-capable, evidence-grounded career document generation.

Every factual claim in a deterministic draft is quoted verbatim from the source
resume or drawn from explicitly allowed target context (company, role, job
description, recipient). When an external LLM provider is requested, its output
is verified with the same grounding guard before it can be used.
"""

from __future__ import annotations

import re
import time
from dataclasses import dataclass, field
from typing import Any
from uuid import UUID

from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.llm.base import LLMMessage, LLMProvider, LLMUsage
from app.core.llm.grounding import verify_no_fabricated_claims
from app.core.llm.provider import complete_with_fallback, get_llm_provider
from app.core.llm.tracking import record_llm_usage
from app.core.resume_text import extract_resume_facts
from app.core.skills_taxonomy import canonicalize_skill_name, extract_skills_from_text
from app.modules.documents.models import DocumentKind
from app.modules.documents.schemas import (
    MAX_HEADLINE_CHARS,
    EvidenceCitation,
    KIND_INFO,
    build_document_title,
)
from app.modules.resumes.models import Resume

GROUNDING_WARNING = "AI draft included details not supported by cited evidence; used a grounded draft instead."

_STOPWORDS: frozenset[str] = frozenset(
    {
        "about", "above", "across", "after", "again", "against", "along", "also", "and", "any", "are", "as", "at",
        "be", "because", "been", "before", "being", "below", "between", "both", "but", "by", "can", "could", "did",
        "do", "does", "doing", "down", "during", "each", "for", "from", "further", "get", "had", "has", "have",
        "having", "he", "her", "here", "hers", "him", "his", "how", "i", "if", "in", "into", "is", "it", "its",
        "just", "know", "like", "may", "me", "more", "most", "my", "no", "nor", "not", "now", "of", "off", "on",
        "once", "only", "or", "other", "our", "out", "over", "own", "per", "please", "same", "she", "should", "so",
        "some", "such", "than", "that", "the", "their", "them", "then", "there", "these", "they", "this", "those",
        "through", "to", "too", "under", "until", "up", "us", "use", "using", "very", "was", "we", "were", "what",
        "when", "where", "which", "while", "who", "whom", "why", "will", "with", "would", "you", "your", "work",
        "working", "team", "role", "experience", "years", "strong", "ability", "skills", "including", "required",
        "preferred", "responsibilities", "qualifications", "help", "looking", "join", "opportunity",
    }
)
_TERM_RE = re.compile(r"[A-Za-z][A-Za-z0-9+#./-]{2,}")
_EXPERTISE_RE = re.compile(
    r"(?i)\b(?:proficient|proficiency|skilled|skill(?:ed)?\s+in|experienced|experience\s+(?:with|in)|"
    r"expert(?:ise)?\s+(?:in|with)|strong\s+(?:in|knowledge\s+of)|knowledgeable\s+(?:in|about)|"
    r"hands-on\s+(?:with|in)|background\s+in)\b[^.\n;]{0,90}\b{skill}\b"
)


class LLMDocumentDraft(BaseModel):
    title: str
    body: str


@dataclass
class DraftResult:
    title: str
    content: str
    evidence_sources: list[dict[str, Any]] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    provider: str = "deterministic"
    used_fallback: bool = False


def _safe_resume_id(value: Any) -> UUID | None:
    if isinstance(value, UUID):
        return value
    if isinstance(value, str):
        try:
            return UUID(value)
        except ValueError:
            return None
    return None


def _salient_terms(text: str) -> set[str]:
    return {
        token.lower()
        for token in _TERM_RE.findall(text.lower())
        if token.lower() not in _STOPWORDS and not token.lower().isdigit()
    }


def _candidate_evidence(
    resume_content: dict[str, Any],
    *,
    resume_id: UUID | None = None,
) -> list[EvidenceCitation]:
    """Collect verbatim substantive text blocks from every resume section."""

    facts = extract_resume_facts(resume_content)
    candidates: list[EvidenceCitation] = []
    seen: set[str] = set()

    def add(section_id: str, section_title: str, snippet: str) -> None:
        cleaned = snippet.strip()
        if len(cleaned) < 12 or cleaned.lower() in seen:
            return
        seen.add(cleaned.lower())
        candidates.append(
            EvidenceCitation(
                resume_id=resume_id,
                section_id=section_id or None,
                section_title=section_title or "Resume",
                snippet=cleaned,
            )
        )

    for entry in facts.entries:
        label = f"{entry['section_title']} — {entry['title']}" if entry["title"] else entry["section_title"]
        for block in entry["blocks"]:
            add(entry["section_id"], label, block)

    for item in facts.bullet_items:
        add(item["section_id"], item["section_title"], item["text"])

    for item in facts.richtext_items:
        add(item["section_id"], item["section_title"], item["text"])

    for group in facts.skill_groups:
        for value in group["values"]:
            add(group["section_id"], group["label"], str(value))

    return candidates


def select_relevant_evidence(
    resume_content: dict[str, Any],
    *,
    job_description: str = "",
    role_title: str = "",
    limit: int = 5,
    resume_id: UUID | None = None,
) -> list[EvidenceCitation]:
    """Rank verbatim resume evidence by relevance to the target role/JD."""

    if limit <= 0:
        return []
    source_id = resume_id or _safe_resume_id(resume_content.get("id")) or _safe_resume_id(resume_content.get("resumeId"))
    candidates = _candidate_evidence(resume_content, resume_id=source_id)
    if not candidates:
        return []

    target = " ".join(part for part in (job_description, role_title) if part)
    jd_skills = {name.lower() for name in extract_skills_from_text(target)}
    salient = _salient_terms(target)

    scored: list[tuple[float, int, EvidenceCitation]] = []
    for index, citation in enumerate(candidates):
        text = citation.snippet.lower()
        cue_text = f"{citation.section_title.lower()} {text}"
        cited_skills = {name.lower() for name in extract_skills_from_text(cue_text)}
        skill_overlap = len(cited_skills & jd_skills)
        term_overlap = len(salient & _salient_terms(cue_text))
        has_metric = 1 if re.search(r"\d", citation.snippet) else 0
        length_bonus = min(1.0, len(citation.snippet) / 180.0)
        score = skill_overlap * 6.0 + term_overlap * 1.5 + has_metric * 1.0 + length_bonus
        scored.append((score, index, citation))

    scored.sort(key=lambda item: (-item[0], item[1]))
    return [citation for _, _, citation in scored[:limit]]


def _supported_skills(facts: Any, all_text: str) -> list[str]:
    """Return real skills from the resume, avoiding unsupported numeric aliases."""

    lowered_text = all_text.lower()
    skills: list[str] = []
    seen: set[str] = set()
    for raw in [*facts.skills, *extract_skills_from_text(all_text)]:
        cleaned = str(raw).strip()
        key = cleaned.lower()
        if not cleaned or key in seen:
            continue
        if re.search(r"\d", cleaned) and cleaned.lower() not in lowered_text:
            continue
        seen.add(key)
        skills.append(cleaned)
    return skills


def _format_list(items: list[str]) -> str:
    if not items:
        return ""
    if len(items) == 1:
        return items[0]
    if len(items) == 2:
        return f"{items[0]} and {items[1]}"
    return ", ".join(items[:-1]) + f", and {items[-1]}"


def _target_phrase(role_title: str, company: str) -> str:
    role = role_title.strip()
    org = company.strip()
    if role and org:
        return f"the {role} role at {org}"
    if role:
        return f"the {role} role"
    if org:
        return f"the opportunity at {org}"
    return "the opportunity with your organization"


def _evidence_sentence(snippet: str) -> str:
    text = snippet.strip()
    if not text:
        return ""
    if text[-1] not in ".!?":
        text += "."
    return text


def _allowed_context(
    facts: Any,
    *,
    company: str,
    recipient_name: str,
    role_title: str,
    job_description: str,
    custom_instructions: str,
) -> list[str]:
    return [
        company,
        role_title,
        job_description,
        recipient_name,
        custom_instructions,
        facts.full_name,
        facts.headline,
    ]


def _grounding_sources(evidence: list[EvidenceCitation], facts: Any) -> list[str]:
    return [citation.snippet for citation in evidence] + [facts.all_text]


def _deterministic_content(
    kind: DocumentKind,
    *,
    facts: Any,
    evidence: list[EvidenceCitation],
    skills: list[str],
    shared_skills: list[str],
    company: str,
    recipient_name: str,
    role_title: str,
    tone: str,
) -> str:
    """Build a grounded plain-text document from resume facts and target context."""

    label = KIND_INFO[kind].label
    role_phrase = _target_phrase(role_title, company)
    org = company.strip() or "your organization"
    name = facts.full_name.strip()
    skills_text = _format_list((shared_skills or skills)[:3])
    primary_skills = _format_list(skills[:3])
    snippets = [citation.snippet for citation in evidence]
    connectors = ["One relevant example: ", "In my recent work: ", "Another accomplishment: "]
    max_evidence = 2 if tone == "concise" or kind in {
        DocumentKind.THANK_YOU_NOTE,
        DocumentKind.FOLLOW_UP_EMAIL,
        DocumentKind.NETWORKING_MESSAGE,
    } else 3
    evidence_lines = [
        f"{connectors[min(index, len(connectors) - 1)]}{_evidence_sentence(snippet)}"
        for index, snippet in enumerate(snippets[:max_evidence])
    ]
    degree_line = ""
    if facts.degrees and kind in {DocumentKind.COVER_LETTER, DocumentKind.LINKEDIN_ABOUT} and tone != "concise":
        degree_line = f"My academic background includes {facts.degrees[0]}."

    closing_by_tone = {
        "professional": "Sincerely",
        "warm": "Warm regards",
        "concise": "Best",
        "confident": "Best regards",
    }
    closing_word = closing_by_tone.get(tone, "Sincerely")
    sign_off = f"{closing_word},\n{name}" if name else closing_word
    skills_sentence = f"My experience includes {skills_text}." if skills_text else ""

    if kind == DocumentKind.LINKEDIN_HEADLINE:
        lead = " ".join((role_title or facts.headline or "Professional").split())
        suffix = " · ".join((shared_skills or skills)[:3])
        headline = f"{lead} | {suffix}" if suffix else lead
        return headline[:MAX_HEADLINE_CHARS].rstrip(" |·-,")

    if kind == DocumentKind.LINKEDIN_ABOUT:
        paragraphs: list[str] = []
        headline = " ".join(facts.headline.split())
        if headline:
            paragraphs.append(f"{headline}.")
        elif primary_skills:
            paragraphs.append(f"I work with {primary_skills}.")
        else:
            paragraphs.append("I am a professional focused on practical, reliable work.")
        if skills_sentence:
            paragraphs.append(f"{skills_sentence} I focus on applying these capabilities to clear, measurable goals.")
        if evidence_lines:
            paragraphs.append(" ".join(evidence_lines))
        if degree_line:
            paragraphs.append(degree_line)
        paragraphs.append("I enjoy collaborating with teams and welcome conversations about meaningful opportunities.")
        return "\n\n".join(paragraphs)

    is_email_style = kind in {
        DocumentKind.THANK_YOU_NOTE,
        DocumentKind.FOLLOW_UP_EMAIL,
        DocumentKind.NETWORKING_MESSAGE,
    }
    subject = ""
    if is_email_style:
        if kind == DocumentKind.THANK_YOU_NOTE:
            subject = f"Subject: Thank You — {role_title} at {company}" if role_title and company else (
                f"Subject: Thank You — {role_title or company or 'Your Time'}"
            )
        elif kind == DocumentKind.FOLLOW_UP_EMAIL:
            subject = f"Subject: Follow-Up — {role_title} at {company}" if role_title and company else (
                f"Subject: Follow-Up — {role_title or company or 'Application'}"
            )
        else:
            subject = f"Subject: Connecting about {role_title}" if role_title else "Subject: Quick Introduction"

    if kind == DocumentKind.COVER_LETTER:
        salutation = f"Dear {recipient_name}," if recipient_name.strip() else "Dear Hiring Manager,"
        if tone == "concise":
            opening = f"I am applying for {role_phrase}"
            opening += f", bringing experience with {skills_text}." if skills_text else "."
            body_parts = [opening]
            if evidence_lines:
                body_parts.append(" ".join(evidence_lines))
            body_parts.append(f"I would appreciate the chance to discuss how I can contribute to {org}. Thank you for your time.")
        else:
            if tone == "warm":
                opening = f"I was pleased to come across {role_phrase}."
            elif tone == "confident":
                opening = f"I am writing to apply for {role_phrase} with confidence in my ability to contribute."
            else:
                opening = f"I am writing to apply for {role_phrase}."
            if skills_text:
                opening += f" My background includes hands-on work with {skills_text}."
            else:
                opening += " I would welcome the chance to discuss how my background can support your team."
            body_parts = [opening]
            if skills_text:
                body_parts.append(
                    f"I am particularly interested in {role_phrase} because it values {skills_text}. "
                    f"I would value the opportunity to bring that experience to {org} and contribute to the team's goals."
                )
            if evidence_lines:
                body_parts.append(" ".join(evidence_lines))
            if degree_line:
                body_parts.append(degree_line)
            body_parts.append(
                "Thank you for your time and consideration. I look forward to the possibility of discussing this role with you."
            )
        return "\n\n".join([salutation, *body_parts, sign_off])

    if kind == DocumentKind.THANK_YOU_NOTE:
        salutation = f"Dear {recipient_name}," if recipient_name.strip() else "Dear Hiring Manager,"
        opening = (
            f"Thank you for taking the time to speak with me about {role_phrase}. "
            f"I appreciated learning more about the team and the work at {org}."
        )
        body_parts = [opening]
        if skills_text:
            body_parts.append(f"Our conversation reinforced my enthusiasm for {skills_text} and {role_phrase}.")
        if evidence_lines:
            body_parts.append(" ".join(evidence_lines))
        body_parts.append("I remain very interested in the opportunity and look forward to hearing from you.")
        return "\n\n".join([subject, salutation, *body_parts, sign_off])

    if kind == DocumentKind.FOLLOW_UP_EMAIL:
        salutation = f"Dear {recipient_name}," if recipient_name.strip() else "Dear Hiring Manager,"
        opening = (
            f"I am following up on my application for {role_phrase} "
            f"and wanted to reiterate my interest in contributing to {org}."
        )
        body_parts = [opening]
        if skills_text:
            body_parts.append(f"{skills_sentence} I believe this experience is relevant to the role.")
        if evidence_lines:
            body_parts.append(" ".join(evidence_lines))
        body_parts.append("Please let me know if any additional information would be helpful. I look forward to hearing from you.")
        return "\n\n".join([subject, salutation, *body_parts, sign_off])

    # NETWORKING_MESSAGE
    salutation = f"Hi {recipient_name}," if recipient_name.strip() else "Hello,"
    if role_title.strip() or company.strip():
        opening = f"I am exploring {role_title.strip() or 'new opportunities'} and wanted to reach out about {org}."
    else:
        opening = "I am reaching out to connect and learn more about your work in this field."
    body_parts = [opening]
    if skills_text:
        body_parts.append(skills_sentence)
    if evidence_lines:
        body_parts.append(" ".join(evidence_lines[:1]))
    body_parts.append("Would you be open to a brief conversation? Thank you for your time and consideration.")
    return "\n\n".join([subject, salutation, *body_parts, f"Best,\n{name}" if name else "Best"])


def _minimal_grounded_content(kind: DocumentKind, *, facts: Any, company: str, role_title: str) -> str:
    """Fallback text with zero unverifiable claims if a generated line is flagged."""

    role_phrase = _target_phrase(role_title, company)
    greeting = f"Dear {facts.full_name}," if False else ("Hello," if kind != DocumentKind.COVER_LETTER else "Dear Hiring Manager,")
    body = f"I am writing regarding {role_phrase}. My resume describes my relevant background and accomplishments."
    return f"{greeting}\n\n{body}\n\nThank you for your time."


def _claims_unverified_expertise(text: str, unverified_skills: list[str]) -> list[str]:
    if not unverified_skills:
        return []
    alternatives = "|".join(re.escape(skill) for skill in unverified_skills)
    pattern = re.compile(_EXPERTISE_RE.pattern.format(skill=alternatives))
    return [f"unsupported skill expertise '{match.group(1)}'" for match in pattern.finditer(text)]


def _build_llm_messages(
    kind: DocumentKind,
    *,
    evidence: list[EvidenceCitation],
    facts: Any,
    company: str,
    recipient_name: str,
    role_title: str,
    job_description: str,
    custom_instructions: str,
    tone: str,
    content_hint: str,
) -> list[LLMMessage]:
    evidence_block = "\n".join(f"- {citation.snippet}" for citation in evidence) or "- (no cited accomplishments)"
    context_lines = [
        f"Document kind: {KIND_INFO[kind].label}",
        f"Tone: {tone}",
        f"Target company: {company or 'not specified'}",
        f"Target role: {role_title or 'not specified'}",
        f"Recipient: {recipient_name or 'not specified'}",
        f"Job description: {job_description[:6000] or 'not provided'}",
        f"User instructions: {custom_instructions or 'none'}",
        f"Candidate name: {facts.full_name or 'not specified'}",
        f"Candidate headline: {facts.headline or 'not specified'}",
        f"Skills on resume: {', '.join(facts.skills[:30]) or 'not specified'}",
    ]
    return [
        LLMMessage(
            role="system",
            content=(
                "You write grounded career documents. Use only facts from the evidence. "
                "Do not invent numbers, metrics, employers, degrees, URLs, emails, or skills. "
                "Never mention skills that are not explicitly listed as candidate skills. "
                "Do not use bracketed placeholders. Return JSON with 'title' and 'body' string fields."
            ),
        ),
        LLMMessage(
            role="user",
            content=(
                "\n".join(context_lines)
                + "\n\nCited evidence (verbatim from resume):\n"
                + evidence_block
                + "\n\nGrounded reference draft (follow its facts closely):\n"
                + content_hint[:4000]
            ),
        ),
    ]


def generate_draft(
    kind: DocumentKind | str,
    *,
    resume: Resume,
    company: str = "",
    recipient_name: str = "",
    role_title: str = "",
    job_description: str = "",
    tone: str = "professional",
    custom_instructions: str = "",
    use_llm: bool = False,
    db: Session | None = None,
    user_id: UUID | None = None,
    provider: LLMProvider | None = None,
) -> DraftResult:
    """Generate a grounded draft for `kind` from `resume` without modifying it."""

    document_kind = kind if isinstance(kind, DocumentKind) else DocumentKind(kind)
    facts = extract_resume_facts(resume.content)
    evidence = select_relevant_evidence(
        resume.content or {},
        job_description=job_description,
        role_title=role_title,
        limit=5,
        resume_id=resume.id,
    )
    evidence_dicts = [citation.model_dump(mode="json") for citation in evidence]
    skills = _supported_skills(facts, facts.all_text)
    candidate_skill_keys = {skill.lower() for skill in skills}
    jd_skills = extract_skills_from_text(f"{job_description} {role_title} {custom_instructions}")
    shared_skills = [skill for skill in jd_skills if skill.lower() in candidate_skill_keys]
    unverified_skills = [skill for skill in jd_skills if skill.lower() not in candidate_skill_keys]
    allowed_context = _allowed_context(
        facts,
        company=company,
        recipient_name=recipient_name,
        role_title=role_title,
        job_description=job_description,
        custom_instructions=custom_instructions,
    )
    sources = _grounding_sources(evidence, facts)

    deterministic_body = _deterministic_content(
        document_kind,
        facts=facts,
        evidence=evidence,
        skills=skills,
        shared_skills=shared_skills,
        company=company,
        recipient_name=recipient_name,
        role_title=role_title,
        tone=tone,
    )
    deterministic_title = build_document_title(document_kind, role_title=role_title, company=company)
    deterministic_violations = verify_no_fabricated_claims(
        sources, deterministic_body, allowed_context_texts=allowed_context
    )
    if deterministic_violations:
        deterministic_body = _minimal_grounded_content(
            document_kind, facts=facts, company=company, role_title=role_title
        )

    base_result = DraftResult(
        title=deterministic_title,
        content=deterministic_body,
        evidence_sources=evidence_dicts,
        warnings=[],
        provider="deterministic",
        used_fallback=False,
    )
    if not use_llm:
        return base_result

    try:
        chosen = provider if provider is not None else get_llm_provider()
    except ValueError:
        return base_result
    if chosen.name == "deterministic":
        return base_result

    messages = _build_llm_messages(
        document_kind,
        evidence=evidence,
        facts=facts,
        company=company,
        recipient_name=recipient_name,
        role_title=role_title,
        job_description=job_description,
        custom_instructions=custom_instructions,
        tone=tone,
        content_hint=deterministic_body,
    )
    started = time.perf_counter()
    result, warning = complete_with_fallback(
        messages,
        LLMDocumentDraft,
        fallback=lambda: LLMDocumentDraft(title=deterministic_title, body=deterministic_body),
        provider=chosen,
        max_tokens=1200,
        temperature=0.2,
    )
    latency_ms = int((time.perf_counter() - started) * 1000)
    if db is not None and user_id is not None:
        usage: LLMUsage = result.usage
        record_llm_usage(db, user_id=user_id, feature=f"document_{document_kind.value}", usage=usage, latency_ms=latency_ms)

    warnings = [warning] if warning else []
    candidate_body = (result.data.body or "").strip()
    violations = verify_no_fabricated_claims(sources, candidate_body, allowed_context_texts=allowed_context)
    violations.extend(_claims_unverified_expertise(candidate_body, unverified_skills))
    if "[" in candidate_body or "]" in candidate_body:
        violations.append("unresolved placeholder brackets")
    if not candidate_body or violations:
        return DraftResult(
            title=deterministic_title,
            content=deterministic_body,
            evidence_sources=evidence_dicts,
            warnings=[*warnings, GROUNDING_WARNING],
            provider=result.usage.provider,
            used_fallback=result.used_fallback,
        )

    candidate_title = (result.data.title or "").strip()[:255] or deterministic_title
    return DraftResult(
        title=candidate_title,
        content=candidate_body,
        evidence_sources=evidence_dicts,
        warnings=warnings,
        provider=result.usage.provider,
        used_fallback=result.used_fallback,
    )
