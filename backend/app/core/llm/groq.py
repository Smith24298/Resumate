"""Groq OpenAI-compatible chat-completions provider with Pydantic parsing."""

from __future__ import annotations

import json
import re
from collections.abc import Callable

import httpx
from pydantic import BaseModel, ValidationError

from app.core.config import settings
from app.core.llm.base import LLMMessage, LLMProviderError, LLMResult, LLMUsage

_JSON_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", re.IGNORECASE)


def _extract_json(text: str) -> object:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end > start:
            return json.loads(cleaned[start : end + 1])
        raise


class GroqProvider:
    name = "groq"

    def __init__(
        self,
        *,
        api_key: str | None = None,
        model: str | None = None,
        base_url: str | None = None,
        timeout: float | None = None,
    ) -> None:
        self.api_key = api_key if api_key is not None else settings.GROQ_API_KEY
        self.model = model or settings.GROQ_MODEL
        self.base_url = (base_url or settings.GROQ_BASE_URL).rstrip("/")
        self.timeout = timeout if timeout is not None else settings.LLM_TIMEOUT_SECONDS

    def _request_completion(
        self,
        client: httpx.Client,
        payload_messages: list[dict[str, str]],
        *,
        max_tokens: int,
        temperature: float,
    ) -> tuple[str, int, int]:
        url = f"{self.base_url}/chat/completions"
        response = client.post(
            url,
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": self.model,
                "messages": payload_messages,
                "temperature": temperature,
                "max_tokens": max_tokens,
                "response_format": {"type": "json_object"},
            },
        )
        if response.status_code >= 400:
            raise LLMProviderError(f"LLM provider returned HTTP {response.status_code}")
        try:
            body = response.json()
            content = body["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError, ValueError) as exc:
            raise LLMProviderError("LLM provider returned a malformed response.") from exc
        if not isinstance(content, str) or not content.strip():
            raise LLMProviderError("LLM provider returned an empty completion.")
        usage = body.get("usage") or {}
        prompt_tokens = int(usage.get("prompt_tokens") or 0)
        completion_tokens = int(usage.get("completion_tokens") or 0)
        return content, prompt_tokens, completion_tokens

    def complete_structured[T: BaseModel](
        self,
        messages: list[LLMMessage],
        response_model: type[T],
        *,
        max_tokens: int | None = None,
        temperature: float = 0.2,
        fallback: Callable[[], T] | None = None,
    ) -> LLMResult[T]:
        if not self.api_key:
            raise LLMProviderError("Groq API key is not configured.")

        max_tok = max_tokens or settings.LLM_MAX_TOKENS
        payload_messages = [{"role": m.role, "content": m.content} for m in messages]
        total_prompt = 0
        total_completion = 0
        raw_text: str | None = None

        try:
            with httpx.Client(timeout=httpx.Timeout(self.timeout)) as client:
                raw_text, p_tok, c_tok = self._request_completion(
                    client,
                    payload_messages,
                    max_tokens=max_tok,
                    temperature=temperature,
                )
                total_prompt += p_tok
                total_completion += c_tok
                try:
                    parsed = response_model.model_validate(_extract_json(raw_text))
                except (json.JSONDecodeError, ValueError, ValidationError) as exc:
                    repair_messages = payload_messages + [
                        {"role": "assistant", "content": raw_text[:8000]},
                        {
                            "role": "user",
                            "content": (
                                "Your previous output was not valid JSON for the requested schema. "
                                f"Validation error summary: {str(exc)[:500]}. "
                                "Return ONLY a valid JSON object matching the requested schema."
                            ),
                        },
                    ]
                    raw_text, p_tok, c_tok = self._request_completion(
                        client,
                        repair_messages,
                        max_tokens=max_tok,
                        temperature=0.0,
                    )
                    total_prompt += p_tok
                    total_completion += c_tok
                    parsed = response_model.model_validate(_extract_json(raw_text))
        except LLMProviderError:
            raise
        except (httpx.HTTPError, json.JSONDecodeError, ValueError, ValidationError) as exc:
            raise LLMProviderError("LLM provider request failed or returned invalid structured data.") from exc

        cost = total_prompt / 1_000_000 * settings.GROQ_INPUT_COST_PER_MILLION + total_completion / 1_000_000 * settings.GROQ_OUTPUT_COST_PER_MILLION
        usage = LLMUsage(
            provider=self.name,
            model=self.model,
            prompt_tokens=total_prompt,
            completion_tokens=total_completion,
            total_tokens=total_prompt + total_completion,
            estimated_cost_usd=round(cost, 8),
        )
        return LLMResult(data=parsed, usage=usage, raw_text=raw_text)
