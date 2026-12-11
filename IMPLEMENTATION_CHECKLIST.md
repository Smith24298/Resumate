# Resumate — Implementation Checklist

All items below are verified as implemented and tested. "Not yet in scope"
items are planned for later phases.

## Authentication & Session

- [x] User registration (`POST /api/v1/auth/register`)
- [x] User login (`POST /api/v1/auth/login`)
- [x] Session restore on startup
- [x] Access token refresh with rotation (`POST /api/v1/auth/refresh-token`)
- [x] Logout with token family revocation (`POST /api/v1/auth/logout`)
- [x] Session expiration handling (401 → refresh → retry)
- [x] Protected route redirection for unauthenticated users
- [x] HttpOnly cookie storage (access_token, refresh_token)
- [x] Same-origin check on auth mutations
- [x] Argon2id password hashing
- [x] Session hint (non-secret localStorage flag)
- [x] E2E coverage: auth success/failure, refresh rotation, logout

## Profile & Preferences

- [x] Get current user (`GET /api/v1/users/me`)
- [x] Update full name (`PATCH /api/v1/users/me`)
- [x] Change password with re-authentication (`POST /api/v1/users/me/change-password`)
- [x] Read appearance preference (`GET /api/v1/users/me/preferences`)
- [x] Persist appearance preference (`PATCH /api/v1/users/me/preferences`)
- [x] Light/dark/system theme support

## Templates

- [x] Template registry in database
- [x] List active templates (`GET /api/v1/templates/`)
- [x] Seed: minimal-ats, professional, technical
- [x] Frontend maps slugs to React rendering components
- [x] Template switching in editor

## Resume CRUD

- [x] Create resume (`POST /api/v1/resumes/`)
- [x] List user resumes (`GET /api/v1/resumes/`)
- [x] Read one resume (`GET /api/v1/resumes/{id}`)
- [x] Update title/content (`PATCH /api/v1/resumes/{id}`)
- [x] Delete resume (`DELETE /api/v1/resumes/{id}`)
- [x] Ownership-scoped queries (cross-user returns 404)
- [x] Canonical schema validation on export
- [x] Content size cap (256 KiB)

## PDF Export

- [x] Export persisted resume to PDF
- [x] Export unsaved editor state to PDF
- [x] Validated document required for export
- [x] LaTeX generation from validated structured data
- [x] PDF compilation with timeout and isolation
- [x] Download with Content-Disposition filename

## Resume Import Review (Phase 2)

- [x] PDF/DOCX upload (`POST /api/v1/resumes/imports`)
- [x] File validation (type, MIME, size)
- [x] Import parsing via Affinda adapter
- [x] Fetch import review (`GET /resumes/imports/{id}`)
- [x] Patch review selections/edits (`PATCH /resumes/imports/{id}/review`)
- [x] Confirm import → create canonical resume (`POST /resumes/imports/{id}/confirm`)
- [x] Idempotent confirmation
- [x] Ownership enforcement on all import routes
- [x] Review state persistence with PATCH
- [x] Import status lifecycle (review_pending → confirmed)

## Import Review Frontend UI

- [x] ImportReviewHeader — back link, filename, title, description
- [x] ImportOverview — sections/items/warnings stats
- [x] PersonalInfoReview — compact profile, grouped location fields
- [x] ExperienceReview — professional entries, readable dates, edit form
- [x] EducationReview — academic records, dates, grades
- [x] ProjectsReview — project entries with dates/organization
- [x] SkillsReview — compact badge grid, search, select all/deselect all
- [x] AdditionalInfoReview — classified info, hides base64/rawText/redactedText
- [x] GenericEntryReview — certifications, languages, etc.
- [x] ExtractedDetails — disclosure for complex metadata/objects
- [x] ReviewFieldEditor — per-value-type editing inputs
- [x] ReviewSection — expandable, selectable section wrapper
- [x] Section selection cascades to entries and fields
- [x] Entry selection cascades to fields
- [x] Individual field selection works
- [x] Selection counts accurate
- [x] Excluding an entry supported
- [x] Original field IDs preserved in PATCH payload
- [x] Autosave with debounce (800ms)
- [x] Save failure recovery with retry
- [x] Unsaved-change protection (beforeunload)
- [x] Confirmation flushing before navigation
- [x] Field-level validation error display from API 422

## Preview

- [x] ResumePreview — A4 canvas, scale-to-fit, page break indicators
- [x] PreviewPanel — preview/LaTeX modes, zoom, copy JSON/LaTeX
- [x] Validation error banner on invalid documents
- [x] Template registry (classic, professional, technical, minimal-ats, modern)
- [x] Mobile preview (60vh height)
- [x] Desktop resizable preview panel

## Error Handling

- [x] ErrorBoundary — catches unexpected render errors, clean UI (no stack traces)
- [x] ApiError — normalized Axios error with status, fieldErrors, detail
- [x] 401 refresh/retry with single in-flight refresh
- [x] 422 field error extraction and display
- [x] Network failure messaging
- [x] Loading, empty, success, unauthorized, server-error states

## Testing

- [x] Backend: pytest unit/integration tests (auth, resume, import, confirm)
- [x] Frontend: Vitest unit/component tests (198 total)
- [x] Frontend E2E: Playwright browser journeys (9 import review tests)
- [x] Frontend E2E: Playwright browser journeys (resume CRUD, autosave, export)
- [x] Lint: ESLint clean
- [x] TypeScript: `tsc -b` clean
- [x] Production build: `vite build` succeeds

## Not Yet in Scope

- [ ] ATS analysis (analysis router not mounted)
- [ ] Job description ingestion/requirement classification
- [ ] Job-intelligence features (required/preferred classification, source references)
- [ ] Version history and sharing/review links
- [ ] Email-based password reset
- [ ] Real-time collaborative editing
- [ ] Redis/Celery background jobs (declared but unused)
