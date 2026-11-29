# Resumate — Architecture Notes

## Architectural direction

Use a modular monolith initially. Keep clear module boundaries without splitting the product into independently deployed services prematurely.

## Backend

The backend is a Python FastAPI application.

Expected responsibilities:

- `app/main.py`: application construction and middleware.
- `app/api/`: API router composition and shared routes.
- `app/modules/`: domain modules such as auth, users, and resumes.
- `app/core/`: configuration and cross-cutting concerns.
- `app/database/`: SQLAlchemy session and database dependencies.
- `tests/`: backend automated tests.

Always inspect the live tree; these paths describe the observed convention and may evolve.

### Backend design rules

- Routes handle HTTP concerns and delegate business logic.
- Pydantic schemas define and validate request/response contracts.
- SQLAlchemy models represent persistence.
- Services contain reusable business operations.
- Database access uses the existing dependency injection pattern.
- Schema changes use Alembic migrations.
- Keep authorization checks server-side and enforce ownership for user resources.

## Frontend

The web app uses React, TypeScript, and Vite.

Suggested separation (adapt to existing code rather than forcing this exact tree):

```text
apps/web/src/
  app/             # app composition and routing
  components/      # shared UI components
  context/         # app-wide providers such as authentication
  features/
    auth/
    dashboard/
    resumes/
  lib/             # API client and shared utilities
  pages/           # route-level screens, if this convention is chosen
  styles/          # global styles and design tokens
  types/           # shared frontend types
```

Avoid maintaining two competing structures (for example, duplicate page and feature implementations). Choose one convention and use it consistently.

## Browser-to-API communication

- Use relative `/api/v1` paths when the Vite development proxy is configured.
- Keep the browser request same-origin where possible.
- Include cookies with `credentials: 'include'` for authenticated requests.
- The backend owns token creation, validation, rotation, and cookie attributes.
- Do not expose tokens to frontend JavaScript.

Verify actual proxy headers and backend origin validation together. Do not disable same-origin protection as a workaround.

## Data flow

A typical authenticated request:

1. React feature calls a typed API function.
2. Shared API client sends the HTTP request.
3. Browser attaches eligible HttpOnly cookies.
4. FastAPI authenticates and authorizes the request.
5. Backend service performs domain logic.
6. SQLAlchemy persists or retrieves data.
7. FastAPI returns a validated response.
8. React updates UI state and renders success/error feedback.

## Resume ownership

Every resume read, update, or delete operation must verify that the authenticated user owns the requested resume. Never trust a client-supplied user ID as authorization.
