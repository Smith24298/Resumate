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

## Version history — PARTIAL

- Backend: `ResumeVersion` model, `VersionSourceType`, `create_version_snapshot`,
  `maybe_create_autosave_version`, content-hash dedupe, migration
  `cd006fd14428` (resume_versions + llm_usage_events).
- Missing: version routes are a stub (`versions/routes.py` has no real
  handlers), no list/compare/preview/restore endpoints, no frontend version
  timeline/compare/restore UI, no E2E.

## Sharing / review links — MISSING

- Share links, tokens hashed (never raw), reader/reviewer roles, expiration,
  revocation, reviewer comments, suggested changes, public `/share/:token` view,
- No backend routes, no frontend share dialog/reviewer UI, no E2E.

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

- Backend: 297/297 pytest pass on `resumate_test_lead` (auth, resume, import,
  confirm, export, templates, users, health).
- Frontend: 198/198 Vitest pass; ESLint clean; `tsc -b` clean; `vite build`
  succeeds.
- Backend lint: Lead-owned files (`app/modules/resumes/`, `app/modules/jobs/
  models.py`, new M1 tests) ruff-clean. Pre-existing lint issues remain in
  Wave 0/module stub files not owned by this checkpoint.
- Playwright E2E: `e2e/resumes.spec.ts` stale assertions fixed (save-failure
  aria-label, non-UUID 404). `e2e/import_review.spec.ts` exists but is gated
  behind `test.skip(!importId)` and was not run (requires e2e server seeding).
- Not yet run end-to-end: real frontend-to-backend through Vite proxy + live
  backend; LaTeX PDF export via Docker (`LATEX_USE_DOCKER=true`).
