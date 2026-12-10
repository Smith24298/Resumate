# Resumate — Backend API Contract Notes

**Important:** Backend source code is authoritative. Re-open the current route and schema files before implementing against this document.

Base prefix observed: `/api/v1`

## Current frontend integration

The frontend consumes authentication, profile and appearance preferences,
resume CRUD, the template registry, and PDF export. Job analysis is not currently
exposed by the backend router.

## Authentication and profile routes observed

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Basic application health |
| POST | `/api/v1/auth/register` | Register a user |
| POST | `/api/v1/auth/login` | Authenticate a user |
| POST | `/api/v1/auth/refresh-token` | Rotate/refresh session tokens |
| POST | `/api/v1/auth/logout` | Revoke refresh-token family and clear cookies |
| GET | `/api/v1/users/me` | Return current authenticated user |
| PATCH | `/api/v1/users/me` | Update the editable profile (`full_name`) |
| POST | `/api/v1/users/me/change-password` | Change the password and revoke all refresh tokens |
| GET | `/api/v1/users/me/preferences` | Read the appearance preference (`light`, `dark`, `system`) |
| PATCH | `/api/v1/users/me/preferences` | Persist the appearance preference |
| GET | `/api/v1/templates/` | List active resume templates |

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

## Resume Import Review API

Resume import review is implemented in `app/modules/resumes/routes.py` and
registered at `/api/v1/resumes/imports`. All routes require the access-token
cookie and scope every query to the authenticated user's ID.

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/resumes/imports` | Create an import from an uploaded PDF/DOCX file (201) |
| GET | `/api/v1/resumes/imports/{import_id}` | Retrieve one owned import review |
| PATCH | `/api/v1/resumes/imports/{import_id}/review` | Persist review selections and field edits |
| POST | `/api/v1/resumes/imports/{import_id}/confirm` | Confirm import and create a canonical resume |

Request shapes:

- `POST`: `multipart/form-data` with `file` field (PDF or DOCX).
- `PATCH`: `{ "sections": ReviewSection[], "warnings?": ReviewWarning[] }`; section
  IDs must match the stored review. Only `selected` and editable field `value`
  may change.

Response shape for `POST`/`GET`: `ResumeImportResponse` with `import_id`,
`status`, `source`, `sections`, `warnings`, `resume_id`, timestamps.

Response shape for `PATCH`: `ReviewPatchResponse` (same as `ResumeImportResponse`).

Response shape for `POST /confirm`: `ResumeResponse` (`id`, `title`, `content`,
`user_id`, timestamps).

---

## Resume API

Resume CRUD is implemented in `app/modules/resumes/routes.py` and registered at `/api/v1/resumes`. All routes require the access-token cookie and scope every query to the authenticated user's ID.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/resumes/` | List the current user's resumes, most recently updated first |
| POST | `/api/v1/resumes/` | Create a resume (201) |
| GET | `/api/v1/resumes/{resume_id}` | Retrieve one owned resume |
| PATCH | `/api/v1/resumes/{resume_id}` | Update `title` and/or `content` |
| DELETE | `/api/v1/resumes/{resume_id}` | Delete one owned resume (204) |

`POST`, `PATCH`, and `DELETE` requests require a same-origin request, matching the auth mutation routes. Read-only `GET` requests do not. A resume that does not exist or belongs to another user returns 404 rather than 403. An invalid UUID is rejected by FastAPI request validation with 422.

Request shapes:

- `POST`: `{ "title": string (1-255), "content": non-empty JSON object }`; both fields are required.
- `PATCH`: `{ "title"?: string (1-255), "content"?: non-empty JSON object }`; at least one field is required and explicit `null` values are rejected.

The backend validates that `content` is a non-empty JSON-serializable object and
runs the canonical `validate_resume_document()` contract used by the editor and
PDF exporter. Malformed structures, unknown section shapes, invalid rich-text
nodes, unsafe URLs, and invalid IDs are rejected with structured validation
errors. Explicit `""` and `null` optional values are preserved. Serialized
content is capped at `MAX_RESUME_CONTENT_BYTES` (256 KiB). Unknown top-level
extension keys are accepted and preserved.

Response shape: `{ id, user_id, title, content, created_at, updated_at }`.

## Profile, password, and appearance preferences

All routes below require the access-token cookie. Mutating routes also require a
same-origin request, matching the auth mutation routes.

- `PATCH /api/v1/users/me` accepts exactly `{ "full_name": string }` and rejects
  any other field (email, IDs, timestamps, etc.) with a validation error. The
  response is the same `UserResponse` shape as `GET /users/me`.
- `POST /api/v1/users/me/change-password` accepts
  `{ "current_password": string, "new_password": string }`. It verifies the
  current password, enforces the shared password policy, rejects reusing the
  current password, rehashes with Argon2id, revokes every active refresh token
  for the user, and clears the auth cookies. It returns
  `{ "message": string, "reauthentication_required": true }`; the user must sign
  in again. No email reset/reset-link flow exists.
- `GET /api/v1/users/me/preferences` returns `{ "theme": "light" | "dark" | "system" }`,
  defaulting to `system`. `PATCH` accepts the same shape. Preferences are stored
  in PostgreSQL (`user_preferences`, one row per user).

## Templates

`GET /api/v1/templates/` returns active templates from the database as
`{ id, name, slug, description, category, preview, config, is_active, created_at, updated_at }`.
The backend seeds three templates idempotently by slug: `minimal-ats`,
`professional`, and `technical`. Metadata lives in the database; the frontend
maps slugs to React rendering components, so no executable code is stored in the
database. The route is public and returns only `is_active = true` rows.


## Job analysis

Job analysis is not currently available over HTTP. The analysis router is not
included by `app/api/router.py`. Do not rely on its schemas or internal module
code as a published API contract until routes are registered and covered by
tests. PDF export is registered and documented below.

## Contract change process

For every API change:

1. Update backend schemas and routes.
2. Add backend tests for success, validation, unauthorized access, and ownership isolation.
3. Document request and response shapes.
4. Update the frontend typed API function.
5. Add integration and E2E coverage where applicable.

## PDF Export (Phase 1)

`POST /api/v1/resumes/{resume_id}/export/pdf`

- **Auth**: requires authenticated user (access cookie).
- **CSRF/same-origin**: required (`Origin` must match request origin when present).
- **Ownership**: resume is resolved through ownership-scoped service; missing/other-user returns `404`.
- **Body** (optional): `{ "title"?: string, "content"?: ResumeDocument }`. When provided, `content` is validated and used for export (supports unsaved editor state). When omitted, latest persisted `resume.content` is exported.
- **Success**: `200` with `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="...pdf"`, body is real PDF bytes (`%PDF`).
- **Errors**: `400/422` invalid document, `422` compilation failure, `504` timeout, `503` compiler unavailable, `401` unauthenticated, `403` bad origin.
- **Security**: no user-submitted LaTeX; LaTeX generated from validated structured data only; compilation runs in isolated temp dir via argument-list subprocess; Docker mode uses `--network none` and resource limits; temp files cleaned up; compiler diagnostics/paths not returned.
