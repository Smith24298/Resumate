# Resumate — Testing and Verification Strategy

## Definition of done

A feature is not complete merely because it renders or compiles. It is complete when its behavior is tested at the appropriate layers and failures are handled.

## Backend tests

Use pytest and the existing project test fixtures.

Cover:

- Successful requests.
- Invalid input and validation errors.
- Authentication and authorization failures.
- Database persistence.
- User/resource ownership isolation.
- Token expiry, refresh rotation, reuse detection, and logout behavior where relevant.
- Error cases and transaction rollback.

Use a dedicated test database. Preserve existing test safety guards. Never run automated tests against development or production databases.

## Frontend checks

Run the scripts actually defined in `apps/resumate/package.json`. At minimum, verify:

- ESLint.
- TypeScript compilation.
- Production build.

Add component tests only where they provide meaningful coverage.

## Integration tests

Exercise the real browser-to-FastAPI path, including:

- Vite proxy behavior in development.
- Same-origin/Origin/Host behavior.
- Cookie set and send behavior.
- Backend validation and error response handling.
- Authentication state transitions.

A mocked API test does not prove backend integration.

## Browser E2E

Playwright is configured in `apps/resumate`. From that directory, install Chromium once with `npm run test:e2e:install`, then run `npm run test:e2e`. The config starts the real FastAPI backend against an isolated SQLite database in `apps/resumate/node_modules/.cache/resumate-e2e/e2e.db` and the Vite dev server, then drives Chromium through the Vite proxy. The backend launcher refuses non-SQLite URLs and production environments, so this suite never points at the development or production database.

Current E2E coverage:

1. Invalid login and registration inputs show feedback; duplicate registration returns the backend conflict, and invalid credentials return 401.
2. Protected routes redirect signed-out users. A registered user receives HttpOnly cookies, restores the session after reload, refreshes with token rotation, signs out, and can sign in again.
3. Resume create, rename, autosave, reload, template selection, export, duplication, and deletion use the real browser-to-FastAPI path.
4. Resume ownership is enforced in the browser path; invalid UUIDs display an error and cross-user reads return 404.
5. Editor field names are accessible, Unicode and HTML-like text persist without becoming markup, and editor/dashboard layouts are checked at mobile, tablet, and desktop widths.
6. A new section and its entry fields persist after reload.
7. Profile name updates and the appearance preference persist across reloads.
8. Direct password change clears the session and requires a fresh sign-in.
9. The editor template selector renders the three database-backed templates and
   persists the selected template.
10. Section JSON editing keeps the last valid document on invalid input.

ATS analysis is not a registered backend route. PDF export is covered by the
browser suite for the professional and technical templates.

## Test environment

- Use isolated databases and test-only credentials.
- Make E2E data unique per run or clean it safely.
- Do not use production credentials or data.
- Do not expose secrets in CI logs.
- Ensure backend and frontend servers are ready before browser tests begin.
- Pin browser installation and CI behavior consistently with the lockfile/tooling.

## CI

Keep existing lint, type-check, build, migration, and backend test jobs intact. Add integration/E2E checks without silently weakening existing gates.

When a test fails, report the actual failing command and error. Do not treat service shutdown or cleanup logs as the root cause unless they are the failing step.
