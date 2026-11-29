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

Playwright is configured in `apps/web`; run it with `npm run test:e2e` from that directory. It starts the real FastAPI backend against `TEST_DATABASE_URL` and the Vite dev server, then drives Chromium through the proxy. E2E tests should exercise user-visible workflows.

Initial authentication journey:

1. Open the application.
2. Register a unique test user.
3. Log in.
4. Confirm authenticated content appears.
5. Reload the page and confirm session restoration.
6. Navigate to a protected route.
7. Log out.
8. Confirm protected content is no longer accessible.
9. Attempt invalid login and verify useful feedback.

Also test duplicate registration and invalid form input where appropriate.

Current E2E suite also covers resume creation/editing, job-description analysis, PDF download, deletion, dark-mode persistence, and protected-route redirects.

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
