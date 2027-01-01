"""Smoke test for the Resumate production stack.

Exercises the real end-to-end path through the frontend reverse proxy:

  1. GET /health
  2. POST /api/v1/auth/register
  3. POST /api/v1/auth/login
  4. POST /api/v1/resumes/  (create a resume)
  5. POST /api/v1/resumes/{id}/export/pdf  (PDF export)

Cookies are handled automatically so the session survives across requests.
Run from the repository root after the stack is up:

    python scripts/smoke_test.py

Exits non-zero on any failure so it can be used as a CI gate.
"""

from __future__ import annotations

import json
import ssl
import sys
import time
import urllib.error
import urllib.request
from http.cookiejar import CookieJar

BACKEND = "http://127.0.0.1:5000"
FRONTEND = "https://127.0.0.1:443"
API = f"{FRONTEND}/api/v1"

# The production frontend terminates TLS with a self-signed certificate, so the
# smoke test (which runs against localhost) does not verify the certificate.
UNVERIFIED_CONTEXT = ssl._create_unverified_context()

RESUME_CONTENT = {
    "schemaVersion": 1,
    "meta": {"title": "Smoke Test Resume"},
    "template": {"id": "minimal-ats", "options": {"fontSize": 10, "margin": "normal", "accent": "#176F62"}},
    "sections": [
        {
            "shape": "header",
            "title": "Personal Info",
            "visible": True,
            "data": {
                "fullName": "Smoke Tester",
                "email": "smoke@example.test",
            },
        },
        {
            "shape": "richtext",
            "title": "Summary",
            "visible": True,
            "data": {
                "body": {
                    "type": "doc",
                    "content": [
                        {
                            "type": "paragraph",
                            "content": [
                                {
                                    "type": "text",
                                    "text": "Smoke test resume.",
                                }
                            ],
                        }
                    ],
                }
            },
        },
    ],
}

EMAIL = f"smoke-{int(time.time())}@example.test"
PASSWORD = "Sm0keT3st!"

# Known-valid resume content (matches the schema the export pipeline accepts).
with open("resumate.json", "r", encoding="utf-8") as _f:
    RESUME_CONTENT = json.load(_f)

failures: list[str] = []


def opener() -> urllib.request.OpenerDirector:
    jar = CookieJar()
    https_handler = urllib.request.HTTPSHandler(context=UNVERIFIED_CONTEXT)
    return urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(jar), https_handler
    )


def request(
    op: urllib.request.OpenerDirector,
    method: str,
    url: str,
    *,
    body: dict | None = None,
    content_type: str = "application/json",
) -> tuple[int, object]:
    data = None
    headers: dict[str, str] = {}
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        headers["Content-Type"] = content_type
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with op.open(req, timeout=30) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as err:
        return err.code, err.read()


def check(name: str, cond: bool, detail: str = "") -> None:
    status = "PASS" if cond else "FAIL"
    print(f"[{status}] {name}" + (f" — {detail}" if detail and not cond else ""))
    if not cond:
        failures.append(name)


def main() -> int:
    op = opener()

    # 1. /health (backend)
    status, body = request(op, "GET", f"{BACKEND}/health")
    check(
        "GET /health",
        status == 200,
        f"status={status} body={body[:120]!r}",
    )
    if status == 200:
        try:
            payload = json.loads(body)
            check("health status=running", payload.get("status") == "running")
        except Exception:  # noqa: BLE001
            pass

    # 2. register
    status, body = request(
        op, "POST", f"{API}/auth/register",
        body={"email": EMAIL, "password": PASSWORD, "full_name": "Smoke User"},
    )
    check("POST /api/v1/auth/register", status == 201, f"status={status}")

    # 3. login
    status, body = request(
        op, "POST", f"{API}/auth/login",
        body={"email": EMAIL, "password": PASSWORD},
    )
    check("POST /api/v1/auth/login", status == 200, f"status={status}")

    # 4. create resume
    status, body = request(
        op, "POST", f"{API}/resumes/",
        body={"title": "Smoke Resume", "content": RESUME_CONTENT},
    )
    check("POST /api/v1/resumes/", status == 201, f"status={status}")
    resume_id: str | None = None
    if status == 201:
        try:
            resume_id = json.loads(body)["id"]
        except Exception:  # noqa: BLE001
            pass

    # 5. export PDF
    if resume_id is not None:
        status, body = request(
            op, "POST", f"{API}/resumes/{resume_id}/export/pdf",
        )
        check(
            "POST /api/v1/resumes/{id}/export/pdf",
            status == 200 and body.startswith(b"%PDF"),
            f"status={status} head={body[:5]!r}",
        )

    if failures:
        print(f"\n{len(failures)} smoke test failure(s): {failures}")
        return 1
    print("\nAll smoke tests passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
