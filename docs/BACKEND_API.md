# Resumate — Backend API Contract Notes

**Important:** This document records the API surface observed during a previous repository inspection. Re-open the current route and schema files before implementing against it. Backend source code is authoritative.

Base prefix observed: `/api/v1`

## Current frontend scope

Phase 1 consumes only the authentication routes and `/users/me` for session management. Resume, analysis, and PDF sections below document backend capabilities that are retained in the repository but are not implemented in the Phase 1 frontend and are not in scope for this phase. Backend source remains authoritative if documentation and routes differ.

## Authentication and profile routes observed

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/health` | Basic application health |
| GET | `/api/v1/health/database` | Database connectivity health |
| POST | `/api/v1/auth/register` | Register a user |
| POST | `/api/v1/auth/login` | Authenticate a user |
| POST | `/api/v1/auth/refresh-token` | Rotate/refresh session tokens |
| POST | `/api/v1/auth/logout` | Revoke refresh-token family and clear cookies |
| GET | `/api/v1/users/me` | Return current authenticated user |

## Authentication behavior observed

- Registration accepts `full_name`, `email`, and `password`.
- Login accepts `email` and `password`.
- Authentication uses backend-managed HttpOnly cookies.
- Access tokens are short-lived; refresh tokens are rotated.
- Reuse detection and token-family revocation are implemented in the inspected backend.
- Authentication mutation routes use a same-origin check.
- Passwords are hashed with Argon2id.

Verify exact response schemas, status codes, cookie names, cookie paths, expiry values, and error formats in current source before relying on them.

## Frontend integration requirements

- Use `credentials: 'include'`.
- Never attempt to read HttpOnly cookies from JavaScript.
- Never store JWTs in localStorage or sessionStorage.
- On application startup, request `/users/me`.
- If the access session is expired and the backend returns 401, attempt refresh according to the backend contract, then retry the current-user request if needed.
- Avoid refresh loops. A failed refresh must transition the app to an unauthenticated state.
- Do not refresh on arbitrary network errors or 5xx responses.
- Logout must clear frontend auth state even if the logout request fails, while surfacing the request failure appropriately.

## Resume API

Resume CRUD is implemented in `app/modules/resumes/routes.py` and registered at `/api/v1/resumes`. All routes require the access-token cookie and scope every query to the authenticated user's ID.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/resumes` | List the current user's resumes, most recently updated first |
| POST | `/api/v1/resumes` | Create a resume (201) |
| GET | `/api/v1/resumes/{resume_id}` | Retrieve one owned resume |
| GET | `/api/v1/resumes/{resume_id}/pdf` | Download an owned resume as a PDF |
| PATCH | `/api/v1/resumes/{resume_id}` | Update `title` and/or `content` |
| DELETE | `/api/v1/resumes/{resume_id}` | Delete one owned resume (204) |

`POST`, `PATCH`, `DELETE`, and job-analysis `POST` requests require a same-origin request, matching the auth mutation routes. Read-only `GET` requests do not. A resume that does not exist or belongs to another user returns 404 rather than 403.

Request shapes:

- `POST`: `{ "title": string (1-255), "content": object (optional, default {}) }`
- `PATCH`: `{ "title"?: string (1-255), "content"?: object }`; at least one field is required and explicit `null` values are rejected. `content` is limited to 100,000 serialized characters.

Response shape: `{ id, title, content, created_at, updated_at }`.

### Canonical resume content

`content` is JSONB, but create and patch requests are normalized into a canonical shape by `app/modules/resumes/schemas.py`. Legacy strings and partial objects remain accepted:

```json
{
  "summary": "Backend engineer focused on Python services.",
  "skills": ["Python", "Django"],
  "experience": [
    {
      "company": "Example Co",
      "role": "Engineer",
      "start_date": "2024-01",
      "end_date": "2026-01",
      "description": "Built REST APIs with Python and Django."
    }
  ],
  "education": [
    {
      "school": "Example University",
      "degree": "BSc",
      "field_of_study": "Computer Science",
      "graduation_year": "2020"
    }
  ]
}
```

Normalization rules:

- Missing `summary` becomes `""`; a summary longer than 5,000 characters is rejected.
- `skills` accepts a list of strings or a comma-separated string.
- `experience` and `education` accept lists of objects; a single object is wrapped in a list.
- Unknown keys are preserved so stored documents are not silently destroyed.

The frontend also normalizes content when reading it, so older records render safely.

## Job analysis API

Implemented in `app/modules/analysis/routes.py` and registered at `/api/v1/analysis`.

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/analysis/resumes/{resume_id}` | Compare an owned resume with a supplied job description |

Request shape:

```json
{ "job_description": "At least 20 characters, at most 20,000 characters." }
```

Response shape (`AnalysisResponse`):

```json
{
  "score": 70,
  "keyword_coverage": 60,
  "matched_keywords": ["python", "django"],
  "missing_keywords": ["postgresql"],
  "strengths": ["Completed sections: Summary, Skills."],
  "suggestions": [
    "Add evidence for 'postgresql' in your summary, skills, or experience if it applies to you."
  ],
  "summary": "Partial alignment. Add missing terms only where you can support them with real experience."
}
```

The current implementation is deterministic and explainable; it is not an LLM-generated assessment and is not a hiring-probability prediction. It extracts up to 20 frequent non-stopword terms from the supplied job description, matches them against string values in the resume, and combines keyword coverage (70%) with completeness of the four canonical sections (30%). If the description contains no usable distinct terms, `score` is 0.

A missing keyword means the resume does not currently provide evidence for that term. It does not mean the user lacks the skill. Suggestions deliberately instruct users not to add experience they cannot honestly support.

Errors: `401` when unauthenticated, `404` when the resume is not owned, `403` for a cross-origin request, and `422` when `job_description` is missing, too short, or too long.

## PDF export API

`GET /api/v1/resumes/{resume_id}/pdf` generates a PDF from the stored canonical sections. It requires the access-token cookie and ownership, but does not require a same-origin header because it is a read-only request.

Successful responses use `Content-Type: application/pdf` and `Content-Disposition: attachment; filename="resume-{resume_id}.pdf"`. The initial renderer is a simple deterministic text layout with one built-in font; template selection, rich typography, and non-Latin fonts are not implemented yet.

Errors: `401` when unauthenticated and `404` when the resume is not owned or the ID is invalid.

## Contract change process

For every API change:

1. Update backend schemas and routes.
2. Add backend tests for success, validation, unauthorized access, and ownership isolation.
3. Document request and response shapes.
4. Update the frontend typed API function.
5. Add integration and E2E coverage where applicable.
