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

Run the scripts actually defined in `apps/web/package.json`. At minimum, verify:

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

Playwright is configured in `apps/web`; run it with `npm run test:e2e` from that directory. It starts the real FastAPI backend against `TEST_DATABASE_URL` and the Vite dev server, then drives Chromium through the proxy. Never point this suite at the development or production database.

Phase 1 E2E coverage:

1. Landing page loads and its navigation reaches login and registration.
2. Login and registration pages load and link back to the landing page.
3. Client-side validation displays field errors.
4. Invalid credentials and backend auth errors are displayed.
5. A unique test user can register and then sign in.
6. The temporary `/session` placeholder appears after sign-in.
7. Reloading restores the session.
8. Sign-out returns the user to login and leaves `/session` protected.
9. Removed product routes render the not-found page.
10. Landing, login, and registration have no horizontal overflow at mobile and tablet widths.

Resume creation, analysis, PDF export, profile management, and dark-mode persistence are not Phase 1 E2E concerns.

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
