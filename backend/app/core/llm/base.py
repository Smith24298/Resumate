"""Typed contracts for LLM providers."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Literal, Protocol

from pydantic import BaseModel


@dataclass(frozen=True)
class LLMMessage:
    role: Literal["system", "user", "assistant"]
    content: str


@dataclass(frozen=True)
class LLMUsage:
    provider: str
    model: str | None = None
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    estimated_cost_usd: float = 0.0


@dataclass
class LLMResult[T: BaseModel]:
    data: T
    usage: LLMUsage
    raw_text: str | None = None
    used_fallback: bool = False
    warnings: list[str] = field(default_factory=list)


class LLMProviderError(RuntimeError):
    """Safe provider failure that never includes API keys or raw prompts."""


class LLMProvider(Protocol):
    name: str
    model: str | None

    def complete_structured[T: BaseModel](
        self,
        messages: list[LLMMessage],
        response_model: type[T],
        *,
        max_tokens: int | None = None,
        temperature: float = 0.2,
        fallback: Callable[[], T] | None = None,
    ) -> LLMResult[T]: ...
