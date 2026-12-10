# Resumate — Agent Instructions

These instructions apply to the entire repository unless a more specific `AGENTS.md` overrides them.

## Mission

Build Resumate, an AI-powered resume-building and ATS optimization platform. Prioritize working product behavior, correct integration with the existing FastAPI backend, security, testability, and maintainability over visual polish alone.

## Mandatory workflow

1. Inspect the repository before editing. Read this file and the relevant files under `docs/`.
2. Verify the current implementation in source code. Documentation can become stale; source code is authoritative.
3. Before a substantial change, state a short plan and identify the files and interfaces affected.
4. Preserve working architecture and existing conventions. Avoid broad rewrites and unrelated cleanup.
5. Implement in small, coherent changes.
6. Run the narrowest relevant tests first, then lint/type-check/build and broader tests.
7. Report commands actually run, results, and anything not verified. Never claim a test passed unless it was run and passed.

## Repository boundaries

- `backend/` is the Python FastAPI application.
- `apps/resumate/` is the React + TypeScript + Vite frontend.
- `.github/workflows/` contains CI workflows.
- `docker-compose.yml` provides local infrastructure. Inspect its current contents before relying on service names or ports.

Do not assume a feature or API exists because a UI needs it. In particular, the SQLAlchemy `Resume` model has existed, but resume CRUD HTTP endpoints were not present in the previously inspected backend. Re-check current routes before implementing resume persistence.

## Backend rules

- Use the existing FastAPI routers, Pydantic schemas, SQLAlchemy models, session dependency, configuration, and service patterns.
- Do not create a second database session mechanism or duplicate existing business logic.
- Keep database changes migration-backed. Never edit an already-applied migration to change deployed schema history.
- Keep development, test, and production database URLs separate.
- Never point automated tests at a development or production database.
- Do not weaken authentication, CSRF/same-origin protections, cookie settings, password hashing, or token rotation to make the frontend easier.
- Do not log passwords, tokens, secrets, or sensitive user data.
- Validate input on the backend even when the frontend also validates it.

## Frontend rules

- Use React and TypeScript; follow the existing Vite project setup.
- Keep API communication, authentication/session logic, pages, reusable components, and types separated.
- Prefer small components and clear types. Avoid `any` unless justified.
- Use the existing API prefix and Vite proxy pattern where applicable. Verify proxy behavior against the backend's same-origin checks.
- Send cookie credentials with browser requests when required (`credentials: 'include'`).
- JWTs must remain in backend-managed HttpOnly cookies. Never read them from JavaScript or store them in localStorage/sessionStorage.
- Handle loading, empty, validation, unauthorized, network, and server-error states.
- Do not hardcode fake records or present mock data as persisted backend data.
- Keep the interface responsive, accessible, and consistent with `docs/FRONTEND_GUIDELINES.md`.

## API contract rules

- Read the actual route and schema implementation before writing a frontend integration.
- Treat backend source as the contract. If the frontend needs an endpoint that does not exist, document the gap and propose/implement the backend API deliberately.
- Do not silently rename request fields or invent response fields.
- Keep API error handling consistent and preserve useful server validation messages.

## Testing requirements

- Backend: run relevant pytest tests and applicable lint/format checks.
- Frontend: run lint, TypeScript compilation, and production build.
- Integration: exercise the real frontend-to-backend path, not only mocked fetch calls.
- E2E: use browser automation (for example Playwright) for complete user journeys when configured.
- CI: add checks in a way that uses isolated test infrastructure and does not expose secrets.
- Test authentication success and failure, session restoration, refresh, logout, and protected routes.
- Do not mark a feature complete merely because the page renders or the build succeeds.

## Dependency and configuration safety

- Avoid adding dependencies unless they materially help.
- Explain new dependencies and update the correct lockfile.
- Never commit `.env`, credentials, API keys, private keys, or production data.
- Update `.env.example` when adding configuration, using safe placeholders only.
- Do not overwrite user changes or discard uncommitted work.

## Completion report

At the end of a task, report:
- What changed and why.
- Files created/modified.
- Backend endpoints or contracts used.
- Tests/commands run and exact outcomes.
- Remaining work, known limitations, and unverified behavior.

If blocked by missing product decisions or an absent backend capability, stop and ask one focused question rather than inventing behavior.
