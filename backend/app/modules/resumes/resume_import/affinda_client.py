
from __future__ import annotations

import mimetypes
from typing import Any

import httpx

from app.core.config import settings


class AffindaClientError(Exception):
    """Base exception for Affinda client errors."""


class AffindaConnectionError(AffindaClientError):
    """Raised when the Affinda parser cannot be reached."""


class AffindaTimeoutError(AffindaClientError):
    """Raised when the Affinda parser takes too long."""


class AffindaResponseError(AffindaClientError):
    """Raised when Affinda returns an invalid response."""


class AffindaClient:
    """
    Async client for the self-hosted Affinda resume parser.

    This class only handles HTTP communication.
    It does not normalize or modify the parser response.
    """

    def __init__(
        self,
        base_url: str | None = None,
        timeout: int | None = None,
    ) -> None:
        self.base_url = (
            base_url or settings.AFFINDA_BASE_URL
        ).rstrip("/")

        self.timeout = (
            timeout or settings.AFFINDA_TIMEOUT
        )

        self.parse_url = f"{self.base_url}/v1/parse"

    async def parse_resume(
        self,
        file_bytes: bytes,
        filename: str,
        content_type: str | None = None,
    ) -> dict[str, Any]:
        """
        Send a resume file to Affinda and return its raw JSON response.

        Args:
            file_bytes: Uploaded file contents.
            filename: Original uploaded filename.
            content_type: MIME type of the uploaded file.

        Returns:
            Original Affinda response as a dictionary.

        Raises:
            AffindaTimeoutError: Parser request timed out.
            AffindaConnectionError: Parser is unreachable.
            AffindaResponseError: Parser returned an invalid response.
        """

        if not file_bytes:
            raise ValueError("Resume file cannot be empty.")

        if content_type is None:
            content_type = (
                mimetypes.guess_type(filename)[0]
                or "application/octet-stream"
            )

        files = {
            "file": (
                filename,
                file_bytes,
                content_type,
            )
        }

        timeout = httpx.Timeout(self.timeout)

        try:
            async with httpx.AsyncClient(
                timeout=timeout,
            ) as client:

                response = await client.post(
                    self.parse_url,
                    files=files,
                )

                response.raise_for_status()

        except httpx.TimeoutException as exc:
            raise AffindaTimeoutError(
                "Affinda parser request timed out."
            ) from exc

        except httpx.HTTPStatusError as exc:
            status_code = exc.response.status_code

            raise AffindaResponseError(
                f"Affinda returned HTTP {status_code}."
            ) from exc

        except httpx.RequestError as exc:
            raise AffindaConnectionError(
                "Could not connect to the Affinda parser."
            ) from exc

        try:
            result = response.json()

        except ValueError as exc:
            raise AffindaResponseError(
                "Affinda returned invalid JSON."
            ) from exc

        if not isinstance(result, dict):
            raise AffindaResponseError(
                "Affinda response must be a JSON object."
            )

        if not isinstance(result.get("data"), dict):
            raise AffindaResponseError(
                "Affinda response is missing the data object."
            )

        return result
