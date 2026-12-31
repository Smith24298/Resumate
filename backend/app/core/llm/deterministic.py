"""Offline deterministic provider (zero network calls, zero token usage)."""

from __future__ import annotations

import json
from collections.abc import Callable

from pydantic import BaseModel

from app.core.llm.base import LLMMessage, LLMProviderError, LLMResult, LLMUsage


class DeterministicProvider:
    name = "deterministic"
    model = None

    def complete_structured[T: BaseModel](
        self,
        messages: list[LLMMessage],
        response_model: type[T],
        *,
        max_tokens: int | None = None,
        temperature: float = 0.2,
        fallback: Callable[[], T] | None = None,
    ) -> LLMResult[T]:
        if fallback is not None:
            return LLMResult(
                data=fallback(),
                usage=LLMUsage(provider=self.name, model=None),
                used_fallback=True,
            )
        for message in reversed(messages):
            start = message.content.find("{")
            end = message.content.rfind("}")
            if start != -1 and end > start:
                try:
                    parsed = response_model.model_validate(json.loads(message.content[start : end + 1]))
                    return LLMResult(
                        data=parsed,
                        usage=LLMUsage(provider=self.name, model=None),
                        used_fallback=True,
                    )
                except ValueError:
                    continue
        raise LLMProviderError("Deterministic provider requires a fallback factory.")
