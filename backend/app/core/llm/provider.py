"""Provider factory and graceful fallback wrapper."""

from __future__ import annotations

from collections.abc import Callable

from pydantic import BaseModel

from app.core.config import settings
from app.core.llm.base import LLMMessage, LLMProvider, LLMProviderError, LLMResult, LLMUsage
from app.core.llm.deterministic import DeterministicProvider
from app.core.llm.groq import GroqProvider


def get_llm_provider() -> LLMProvider:
    mode = (settings.LLM_PROVIDER or "auto").strip().lower()
    if mode == "deterministic":
        return DeterministicProvider()
    if mode == "groq":
        return GroqProvider()
    if mode == "auto":
        return GroqProvider() if settings.GROQ_API_KEY else DeterministicProvider()
    raise ValueError(f"Unknown LLM_PROVIDER '{settings.LLM_PROVIDER}'. Expected auto, groq, or deterministic.")


def complete_with_fallback[T: BaseModel](
    messages: list[LLMMessage],
    response_model: type[T],
    *,
    fallback: Callable[[], T],
    provider: LLMProvider | None = None,
    max_tokens: int | None = None,
    temperature: float = 0.2,
) -> tuple[LLMResult[T], str | None]:
    """Run structured completion, falling back deterministically on provider errors.

    Never fabricates token counts: fallback results always report zero tokens.
    Returns (result, warning_message_if_fallback_used).
    """
    chosen = provider if provider is not None else get_llm_provider()
    try:
        result = chosen.complete_structured(
            messages,
            response_model,
            max_tokens=max_tokens,
            temperature=temperature,
            fallback=fallback,
        )
        warning = None
        if result.used_fallback and chosen.name != "deterministic":
            warning = "The AI provider was unavailable; a deterministic grounded draft was used instead."
        elif result.used_fallback and chosen.name == "deterministic":
            warning = "Generated with the offline deterministic engine (no external LLM call)."
        return result, warning
    except LLMProviderError:
        data = fallback()
        return (
            LLMResult(
                data=data,
                usage=LLMUsage(provider="deterministic", model=None),
                used_fallback=True,
            ),
            "The AI provider could not complete the request; a deterministic grounded result was used instead.",
        )
