"""Persistence helpers for LLM usage records."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy.orm import Session

from app.core.llm.base import LLMUsage
from app.core.llm.models import LLMUsageEvent


def record_llm_usage(
    db: Session,
    *,
    user_id: UUID,
    feature: str,
    usage: LLMUsage,
    latency_ms: int = 0,
) -> LLMUsageEvent:
    """Add (flush, no commit) a usage event row. Caller owns transaction commit."""
    event = LLMUsageEvent(
        user_id=user_id,
        feature=feature,
        provider=usage.provider,
        model=usage.model,
        prompt_tokens=usage.prompt_tokens,
        completion_tokens=usage.completion_tokens,
        total_tokens=usage.total_tokens,
        estimated_cost_usd=usage.estimated_cost_usd,
        latency_ms=max(0, int(latency_ms)),
    )
    db.add(event)
    db.flush()
    return event
