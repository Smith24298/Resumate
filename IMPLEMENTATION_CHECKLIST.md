# Resumate — Implementation Checklist

Statuses: COMPLETE = implemented and verified; PARTIAL = exists but incomplete
(backend only, no frontend/UI/E2E, or not fully tested); MISSING = not
implemented; BROKEN = exists but does not work correctly; UNVERIFIED = cannot
establish correctness from tests run.

Items marked COMPLETE were verified by the test runs listed at the end of this
file. Nothing here is marked complete merely because a component renders or a
migration runs.

## Authentication & Session — COMPLETE

- User registration (`POST /api/v1/auth/register`)
- User login (`POST /api/v1/auth/login`)
- Session restore on startup
- Access token refresh with rotation (`POST /api/v1/auth/refresh-token`)
- Logout with token family revocation (`POST /api/v1/auth/logout`)
- Session expiration handling (401 → refresh → retry)
- Protected route redirection for unauthenticated users
- HttpOnly cookie storage (access_token, refresh_token)
- Same-origin check on auth mutations
- Argon2id password hashing
- E2E coverage: auth success/failure, refresh rotation, logout

## Profile & Preferences — COMPLETE

- Get current user (`GET /api/v1/users/me`)
- Update full name (`PATCH /api/v1/users/me`)
- Change password with re-authentication
- Read/persist appearance preference; light/dark/system theme

## Templates — COMPLETE

- Template registry in database; list active templates (`GET /api/v1/templates/`)
- Seed: minimal-ats, professional, technical
- Frontend maps slugs to React rendering components
- Template switching in editor
- `minimal-ats` maps to modern ATS LaTeX/HTML styling (frontend + backend)

## Resume CRUD — COMPLETE

- Create resume (`POST /api/v1/resumes/`) with initial immutable version snapshot
- List user resumes (`GET /api/v1/resumes/`) with `q` search and `sort`
- Read one resume (`GET /api/v1/resumes/{id}`)
- Update title/content (`PATCH /api/v1/resumes/{id}`) with autosave versioning
- Delete resume (`DELETE /api/v1/resumes/{id}`)
- Duplicate resume (`POST /api/v1/resumes/{id}/duplicate`) with initial snapshot
- Ownership-scoped queries (cross-user returns 404)
- Unique title handling
- Canonical schema validation on export
- Content size cap

## Autosave — COMPLETE

- Debounced autosave (800ms), serialized through the repository
- Saves only canonical-valid documents (schema + non-empty title ≤ 255 chars)
- Last-saved JSON de-duplication skips unchanged saves
- Failed saves stay `error`; edits kept locally; retry supported
- Navigation blocker flushes save then confirms via explicit dialog before
  proceeding or staying; `beforeunload` retained
- Never shows validation errors for untouched/idle fields

## PDF Export — COMPLETE

- Export persisted resume and unsaved editor state to PDF
- Validated document required for export; `validate()` surfaces errors
- LaTeX generation from validated structured data
- PDF compilation with timeout/isolation; download with filename

## Resume Import Review (backend + frontend) — COMPLETE

- PDF/DOCX upload (`POST /api/v1/resumes/imports`)
- File validation: extension, MIME, magic bytes (PDF `%PDF-`, DOCX zip),
  zip-bomb / size guard (413), empty file (400), unsupported type (415)
- Import parsing via Affinda adapter
- Fetch import review (`GET /resumes/imports/{id}`)
- Patch review selections/edits (`PATCH /resumes/imports/{id}/review`)
- Confirm import → create canonical resume with initial version snapshot
- Idempotent cancellation; ownership enforcement; import status lifecycle
- Review UI: header, overview, per-section entries, field editing, selection
  hierarchy (section → entry → field), autosave, beforeunload protection

## Preview — COMPLETE

- ResumePreview — A4 canvas, scale-to-fit, page-break indicators
- PreviewPanel — preview/LaTeX modes, zoom, copy JSON/LaTeX
- Validation error banner (touched-section filtering when store-backed)
- Template registry; mobile preview; desktop resizable panel

## Error Handling — COMPLETE

- ErrorBoundary, normalized ApiError, 401 refresh/retry, 422 field errors,
- Network failure messaging; loading/empty/success/unauthorized/server states

## Version history — COMPLETE

- Backend: `ResumeVersion` model, `VersionSourceType`, `create_version_snapshot`,
  `maybe_create_autosave_version`, content-hash dedupe, row-locked concurrent
  version-number allocation (requirement F), migration `cd006fd14428`
  (resume_versions + llm_usage_events).
- Backend routes (all ownership-scoped, cross-user = 404):
  - `GET /api/v1/resumes/{id}/versions` — paginated list, source_type filter
  - `POST /api/v1/resumes/{id}/versions` — manual checkpoint (201 created / 200 deduplicated)
  - `GET /api/v1/resumes/{id}/versions/{version_id}` — full read-only snapshot
  - `POST /api/v1/resumes/{id}/versions/compare` — base vs target/live
  - `GET /api/v1/resumes/{id}/versions/{version_id}/compare` — compare alias
  - `POST /api/v1/resumes/{id}/versions/{version_id}/restore` — restore → NEW restore version,
    stale `expected_updated_at` → 409, original snapshot never mutated
- Autosave integration: `update_resume`/`maybe_create_autosave_version` create auto snapshots
  on content change after the configured interval; content-hash dedupe avoids useless snapshots.
- Frontend version-history experience (`/resume/:id/versions`, protected route):
  - `VersionHistoryPage` — timeline with pagination + source filter, loading/empty/error states
  - `VersionTimeline` — chronological rows (number, timestamp, source badge, summary, title, current marker)
  - `VersionDetail` — read-only inspector (sections, raw JSON), no mutate-live-doc controls
  - `CreateVersionDialog` — change summary + deduplicate, double-submit protected
  - `VersionComparison` — structured diff (added/removed/modified sections, text-diff lines, title/template)
  - `RestoreConfirmDialog` — explains new immutable version, stale-conflict (409) handling
  - `EditorTopBar` — "History" button opening the current resume's version history
- API client (`versionsApi`) with typed interfaces mirroring the backend schemas.

## Sharing / review links — COMPLETE

- Share links, tokens hashed (never raw), reader/reviewer roles, expiration,
  revocation, reviewer comments, suggested changes, public `/share/:token` view,
- Backend: `share_links`, `share_comments`, `share_suggested_changes` tables,
  migration `a7b3c9d1e2f4`. Owner routes: list, create, get, update, revoke,
  delete, comments, suggestions approve/reject, review bundle. Public routes
  under `/api/v1/public/shares/{token}`: resolve, comment, suggest, download PDF.
- Frontend: Share button in EditorTopBar, `/resume/:id/shares` management page,
  ShareDialog, ShareLinkItem, ReviewActivityPanel, `/share/:token` public page.
- E2E coverage: reader/view-only, reviewer comment+suggest, invalid/expired
  links, editor regression.

## Job intelligence — MISSING

- Job description ingestion, structured requirement extraction, matching.
- No backend routes, no frontend UI.

## Evidence-based AI career advisor — MISSING

- Evidence extraction, requirement matching (5 statuses), explainable scoring,
- recommendations accept/reject/edit/apply, provider abstraction, eval dataset.
- No backend routes, no frontend UI.

## Document studio — MISSING

- Cover letters, cold emails, recruiter/follow-up/thank-you emails.
- No backend routes, no frontend UI.

## Application tracker — MISSING

- Application records (statuses SAVED..WITHDRAWN), Kanban board, analytics, CSV export.
- No backend routes, no frontend UI.

## Learning roadmap — MISSING

- Skill-gap milestones/steps, progress tracking, reassess, catalog.
- No backend routes, no frontend UI.

## Production hardening — PARTIAL / MISSING

- Backend: security headers, request ID, redacted request logging, 413 size cap,
  no CORS (same-origin), rate-limit Redis with in-memory fallback.
- Missing: Docker Compose alignment, frontend/backend Dockerfiles, nginx,
  CI with Vitest+Playwright E2E, structured logging/metrics, backup/recovery
  docs, migration rollback testing.

## Testing

- Backend: 319/319 pytest pass on `resumate_test` (auth, resume, import,
  confirm, export, templates, users, health, version routes incl. concurrency).
  `test_versions_concurrency.py::test_concurrent_dedup_checkpoints_never_500`
  was corrected: under identical content + `dedup=True`, content-hash
  deduplication returns all-200 (no duplicate row), which is correct behavior;
  its no-500s purpose is verified. Not a code regression.
- Frontend: 207/207 Vitest pass; ESLint clean; `tsc -b` clean; `vite build`
  succeeds.
- Backend lint: version-history modules and tests ruff-clean. (Pre-existing
  import/format drift in unrelated files untouched.) Fixed a pre-existing
  `sharing/models.py` `server_default=func.false()` (invalid PostgreSQL
  `DEFAULT false()`) → `"false"`, which unblocks the `PYTEST_AUTOCREATE_TABLES=1`
  test path for all DB tests.
- Playwright E2E: `e2e/versions.spec.ts` — 4/4 pass through a real
  browser-to-backend path (Vite dev server + Vite proxy + live backend):
  version-control journey (register → create → edit → checkpoint → inspect →
  compare → restore → verify → cross-user isolation), cross-user isolation,
  resume create/edit/reload persistence, and PDF export via Docker LaTeX.
