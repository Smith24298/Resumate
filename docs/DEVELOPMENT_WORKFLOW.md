# Resumate — AI-Assisted Development Workflow

## Working agreement

Use the coding agent for implementation speed, but keep engineering decisions evidence-based. The agent should inspect first, implement incrementally, and prove behavior with tests.

## Per-task workflow

1. **Understand** — inspect relevant code, docs, routes, schemas, tests, and git status.
2. **Plan** — summarize the intended change, affected files, risks, and test plan.
3. **Implement** — make the smallest coherent change.
4. **Verify** — run targeted tests, then relevant lint/type-check/build commands.
5. **Integrate** — exercise real service boundaries when the task crosses frontend/backend.
6. **Review** — inspect the diff for secrets, unrelated edits, weakened security, and untested behavior.
7. **Report** — state what changed, evidence, and remaining gaps.

## Agent behavior

- Do not ask the user to repeat information already available in the repository.
- Ask a focused question only when a product decision or missing requirement blocks safe implementation.
- Do not generate a large speculative architecture before inspecting the code.
- Do not make unrelated changes.
- Do not auto-commit or push unless explicitly requested.
- Preserve uncommitted user work.
- If a command fails, diagnose the actual failing step and fix the cause rather than hiding the failure.
- Explain important architectural decisions briefly in the final report.

## Suggested implementation order

1. Finish frontend application entry point and app shell.
2. Integrate authentication with the existing backend.
3. Verify registration/login/session restoration/logout in a browser.
4. Add authentication E2E coverage and CI.
5. Design the resume API contract and implement backend CRUD with ownership checks.
6. Integrate resume dashboard/editor with real endpoints.
7. Implement ATS analysis and PDF workflows only after their service contracts are clear.

## Human learning/review

The user may ask for an explanation after implementation. Be ready to explain:

- What each changed file does.
- How data moves through the app.
- Why a particular API or state-management pattern was selected.
- Security implications.
- How to reproduce tests locally.

Do not confuse generating code quickly with skipping code review or verification.
