# Resumate — Architecture Deep Dive

This document explains how the pieces of Resumate connect at runtime. It is
grounded in the current source tree, not in older planning notes. When this
document and the source disagree, the source wins.

Use it with:

- `docs/ARCHITECTURE.md` for the high-level module conventions.
- `docs/BACKEND_API.md` for the HTTP contract.
- `docs/TESTING_STRATEGY.md` for verification expectations.
- `graphify-out/wiki/index.md` for generated, community-by-community navigation.

---

## 1. System at a glance

Resumate is a modular monolith with a React single-page app and a FastAPI
backend. The browser and API share an origin in development through the Vite
proxy, which is important because authentication uses HttpOnly cookies and a
backend same-origin check.

```mermaid
flowchart LR
  Browser["React SPA<br/>apps/resumate/src"] -->|"Axios /api/v1/*<br/>withCredentials"| Proxy["Vite proxy<br/>vite.config.ts"]
  Proxy -->|"Host + Origin preserved"| API["FastAPI<br/>app.main:app"]
  API --> Routers["app/api/router.py<br/>/auth · /users · /resumes"]
  Routers --> Services["Module services"]
  Services --> DB[("PostgreSQL / SQLite<br/>SQLAlchemy")]
  Services --> Export["Export pipeline<br/>validate → LaTeX → PDF"]
  Export --> Compiler["pdflatex / xelatex / lualatex<br/>or Docker TeX Live"]
```

Runtime pieces:

| Layer | Location | Responsibility |
|---|---|---|
| Browser app | `apps/resumate/src` | Auth state, dashboard, editor, local validation, autosave, downloads |
| Dev proxy | `apps/resumate/vite.config.ts` | Forwards `/api` while preserving `Host`/`Origin` (`changeOrigin: false`) |
| API composition | `backend/app/main.py`, `backend/app/api/router.py` | Builds the app and mounts `/api/v1` |
| Domain modules | `backend/app/modules/{auth,users,resumes}` | Routes, schemas, services, models, security |
| Persistence | `backend/app/database` | One SQLAlchemy engine/session factory and request-scoped sessions |
| Configuration | `backend/app/core/config.py` | Environment-backed settings |
| Export | `backend/app/modules/resumes/{document_validation,latex_generator,latex_compiler,export_service}.py` | Structured content → LaTeX → PDF |

`docker-compose.yml` provides PostgreSQL on `127.0.0.1:5433`, Redis on
`127.0.0.1:6380`, and a TeX Live image for Docker-based PDF compilation. The
backend does not read Compose service names directly; `DATABASE_URL`,
`REDIS_URL`, and the `LATEX_*` settings must point at the right endpoints.

---

## 2. Repository map

### Backend

```
backend/app/
  main.py                  FastAPI app, /health
  api/router.py            Mounts module routers under /api/v1
  core/config.py           Pydantic settings
  core/redis.py            Shared Redis client (declared, currently unused)
  core/celery_app.py       Celery app (declared, no tasks yet)
  database/base.py         Declarative Base
  database/session.py      Engine + SessionLocal
  database/dependencies.py get_db request dependency
  modules/auth/            Cookies, JWT access tokens, refresh rotation, guards
  modules/users/           User + preferences models, profile/preferences/password routes
  modules/templates/       Template registry model, idempotent seed, public list route
  modules/resumes/         Resume model, CRUD, canonical validation, export pipeline
backend/migrations/        Alembic history
backend/tests/             Pytest unit/integration/E2E server tests
```

### Frontend

```
apps/resumate/src/
  main.tsx                 Provider composition and React root
  router.tsx               Route table
  context/                 AuthProvider, ThemeProvider, and context types
  components/auth/         ProtectedRoute
  lib/apiClient.ts         Axios instance, 401 refresh/retry, ApiError, blob download
  lib/auth/                Auth API, shared refresh, session hint, session events
  lib/users/               Typed profile, password, preferences wrappers
  lib/templates/           Typed template registry wrapper
  lib/theme/               Theme cache and DOM application helpers
  lib/resumes/api.ts       Typed resume endpoint wrappers
  data/                    Repository contract, API implementation, active singleton
  model/                   Zod schema, migration, validation, LaTeX preview, samples
  store/documentStore.ts   Zustand editor state, undo/redo, debounced autosave
  pages/                   Dashboard, editor, profile, session, auth pages
  components/              Layout, editor, forms, preview, account, dashboard, UI primitives
apps/resumate/e2e/         Playwright browser journeys
```

---

## 3. Backend composition and request lifecycle

`backend/app/main.py` constructs the `FastAPI` app, mounts `api_router` under
`settings.API_PREFIX` (`/api/v1`), and exposes an unauthenticated `/health`
probe. There is no CORS middleware: the browser app is expected to be same-origin
with the API, and mutation routes enforce that expectation themselves.

```mermaid
sequenceDiagram
  participant B as Browser
  participant R as FastAPI router
  participant D as Dependencies
  participant S as Service
  participant DB as SQLAlchemy

  B->>R: GET /api/v1/resumes/ (cookies)
  R->>D: get_db + get_current_user
  D->>DB: select User where id = JWT.sub
  D-->>R: User
  R->>S: get_user_resumes(db, user.id)
  S->>DB: select Resume where user_id = user.id
  S-->>R: Resume rows
  R-->>B: ResumeResponse[] (Pydantic)
```

Conventions visible in the code:

- Routes stay HTTP-focused: parse the request, call a service, convert errors to
  `HTTPException`, and return a response schema.
- Services own persistence and commit boundaries.
- Pydantic schemas define request and response contracts.
- `database.dependencies.get_db()` creates one session per request and closes it
  in `finally`; services receive that session instead of creating their own.
- Ownership is part of the query/service call, not a post-hoc UI check.

---

## 4. Authentication and session flow

### 4.1 Registration and login

`backend/app/modules/auth/routes.py` exposes:

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/v1/auth/register` | Create user, set cookies, return `UserResponse` |
| `POST` | `/api/v1/auth/login` | Verify credentials, set cookies, return `UserResponse` |
| `POST` | `/api/v1/auth/refresh-token` | Rotate refresh token, set new cookies |
| `POST` | `/api/v1/auth/logout` | Revoke token family and delete cookies |
| `GET` | `/api/v1/users/me` | Return the current user |
| `PATCH` | `/api/v1/users/me` | Update the editable profile (`full_name`) |
| `POST` | `/api/v1/users/me/change-password` | Rehash password and revoke refresh tokens |
| `GET` | `/api/v1/users/me/preferences` | Read the appearance preference |
| `PATCH` | `/api/v1/users/me/preferences` | Persist the appearance preference |
| `GET` | `/api/v1/templates/` | List active resume templates |

`services.register_user` and `services.login_user`:

1. Look up the user by email.
2. Hash/verify the password through `security.py` (`pwdlib` Argon2).
3. Mint a short-lived access JWT through `tokens.create_access_token`.
4. Create a refresh token through `store_refresh_token`.
5. Commit and return a `RegisterResponse`/`LoginResult`.

The route then writes two HttpOnly cookies and returns only the `UserResponse`.
Raw access and refresh tokens never appear in the JSON body.

Cookie settings come from `settings`:

- `access_token`: JWT, `ACCESS_TOKEN_EXPIRE_MINUTES` (default 15).
- `refresh_token`: opaque random string, `REFRESH_TOKEN_EXPIRE_DAYS` (default 7).
- `httponly=True`, `samesite="lax"`, `path="/"`.
- `secure=True` only when `APP_ENV == "production"`.

### 4.2 Access-token authentication

`modules/auth/dependencies.get_current_user`:

1. Reads the `access_token` cookie.
2. Decodes it with `tokens.decode_access_token`, which verifies signature,
   issuer, audience, expiry, and the required claims/type.
3. Converts `sub` to a UUID and loads the user.
4. Raises `401` for a missing/invalid token or unknown user.

Resume routes use `resumes/dependencies.get_current_active_user`, which adds an
`is_active` check and raises `403` for disabled accounts.

`require_same_origin` is a dependency on every cookie-authenticated mutation
(auth register/login/refresh/logout and resume create/update/delete/export).
When an `Origin` header is present, it must normalize to the same scheme,
hostname, and effective port as `request.base_url`; otherwise the request gets
`403`. Requests without an `Origin` header are allowed, which keeps non-browser
clients and tests working while still blocking cross-site browser writes.

### 4.3 Refresh rotation and reuse detection

`refresh_tokens.py` generates `secrets.token_urlsafe(64)` and stores only the
SHA-256 hash. `services.rotate_refresh_token`:

1. Loads the token row `FOR UPDATE`.
2. If unknown → `ValueError("Invalid refresh token")`.
3. If already revoked → revoke the entire token family and raise
   `RefreshTokenReuseError`.
4. If expired → `ValueError("Refresh token expired")`.
5. Otherwise mark the old row revoked, create a new token in the same
   `family_id`, record `replaced_by_token_id`, and commit.

A stolen token that gets used after rotation therefore invalidates the whole
family, including the legitimate user's current token. Logout revokes the
family associated with the presented refresh cookie.

### 4.4 Frontend session lifecycle

`AuthProvider` owns the client side:

- A non-secret `localStorage` hint (`resumate:session-hint`) decides whether an
  initial session restore is worth attempting. It never contains tokens or user
  data.
- On startup (or when `ProtectedRoute` asks), `restoreSession()` calls
  `getCurrentUserWithRefresh()`: `GET /users/me`, then one shared refresh and
  retry if the access cookie is rejected.
- `refreshSessionOnce()` in `lib/auth/session.ts` de-duplicates concurrent
  refreshes with a module-level in-flight promise.
- Successful login/register/refresh set the hint and auth state.
- Logout clears local auth state even if the server request fails, and surfaces
  the failure as a notice.
- A failed refresh during any request dispatches `resumate:session-expired`;
  `AuthProvider` clears the hint and returns to unauthenticated.

```mermaid
sequenceDiagram
  participant UI as ProtectedRoute
  participant AP as AuthProvider
  participant S as session.ts
  participant API as FastAPI

  UI->>AP: restoreSession()
  AP->>API: GET /users/me (access cookie)
  alt access cookie valid
    API-->>AP: User
  else 401
    AP->>S: refreshSessionOnce()
    S->>API: POST /auth/refresh-token (refresh cookie)
    API-->>S: User + rotated cookies
    S-->>AP: User
    AP->>API: GET /users/me retry
  end
  AP-->>UI: authenticated
```

---

## 5. Resume storage and CRUD

### 5.1 Data model

`backend/app/modules/resumes/models.py` defines `Resume`:

- `id`: UUIDv7 primary key.
- `user_id`: foreign key to `users.id`, indexed, cascade delete.
- `title`: `String(255)`.
- `content`: JSON column holding the structured resume document.
- `created_at`, `updated_at`: timezone-aware timestamps; `updated_at` is
  refreshed on update.

The backend deliberately does not duplicate the frontend document schema in the
CRUD layer. `ResumeCreate`/`ResumeUpdate` only require a non-empty,
JSON-serializable object. Full structural validation happens on the export path
in `document_validation.py`.

### 5.2 CRUD routes

`backend/app/modules/resumes/routes.py` exposes:

| Method | Path | Behavior |
|---|---|---|
| `POST` | `/api/v1/resumes/` | Create owned resume; `201` |
| `GET` | `/api/v1/resumes/` | List owned resumes, newest update first |
| `GET` | `/api/v1/resumes/{id}` | Read one owned resume |
| `PATCH` | `/api/v1/resumes/{id}` | Update `title` and/or `content` |
| `DELETE` | `/api/v1/resumes/{id}` | Delete owned resume; `204` |
| `POST` | `/api/v1/resumes/{id}/export/pdf` | Render persisted or supplied content to PDF |

Every single-resume lookup goes through `services.get_resume`, which calls
`ensure_resume_owner`. A missing resume and another user's resume both surface
as `404 Resume not found.` so the API does not leak existence.

`ResumeUpdate` rejects an empty PATCH body and explicit `null` fields. Update
uses `exclude_unset=True`, so omitted fields stay unchanged. Title whitespace is
trimmed and empty titles are rejected.

---

## 6. PDF export pipeline

Export is the most security-sensitive path because it turns user content into a
document processed by an external tool.

```mermaid
flowchart LR
  Route["POST /resumes/{id}/export/pdf"] --> Own["get_resume()<br/>ownership check"]
  Own --> Payload{"Optional unsaved<br/>content?"}
  Payload -->|yes| Validate
  Payload -->|no| Persisted["resume.content"]
  Persisted --> Validate["document_validation.py<br/>Pydantic + safe hrefs"]
  Validate --> Latex["latex_generator.py<br/>escape + macro render"]
  Latex --> Compile["latex_compiler.py<br/>temp dir, timeout"]
  Compile --> Check["%PDF check"]
  Check --> Response["application/pdf<br/>Content-Disposition"]
```

Steps:

1. **Authorize and load.** `get_resume` scopes the lookup to the current user.
2. **Choose content.** If the request body includes `content`, that unsaved
   editor state is used; otherwise the persisted `resume.content` is used.
3. **Validate.** `validate_resume_document` runs a strict Pydantic model over the
   document: section shapes, item fields, rich-text node types, safe
   `http`/`https`/`mailto` links, font size, margin, and hex accent colour.
   Unknown keys are allowed and preserved, but only known fields are rendered.
4. **Generate LaTeX.** `latex_generator.py` escapes all ten LaTeX special
   characters, formats dates, emits only safe `\href` values, and produces the
   same macro contract used by the browser LaTeX preview.
5. **Compile.** `latex_compiler.py` writes `resume.tex` into an isolated
   temporary directory and runs the configured engine with:
   `-interaction=nonstopmode`, `-halt-on-error`, `-no-shell-escape`, and a
   timeout. It uses a minimal environment, never `shell=True`, and deletes the
   temp directory afterward. If `LATEX_USE_DOCKER` is enabled, it falls back to
   `docker run --rm --network none` with CPU, memory, and PID limits.
6. **Verify and return.** The output must start with `%PDF`; otherwise the
   request fails. Compiler diagnostics are not returned to the client.
7. **Name the file.** `pdf_filename` strips unsafe characters and
   `content_disposition` emits both plain and RFC 5987 `filename*` values.

Failure mapping: invalid document → `400/422`, compile failure → `422`,
timeout → `504`, no compiler available → `503`.

The frontend export button (`EditorTopBar`) sends the currently validated
document, not just the last autosaved copy, so a PDF reflects unsaved edits when
they are valid.

---

## 7. Frontend architecture

### 7.1 Boot and providers

`src/main.tsx` composes providers in this order:

```tsx
<AuthProvider>
  <RepositoryProvider>
    <ToastProvider>
      <App />
    </ToastProvider>
  </RepositoryProvider>
</AuthProvider>
```

- `AuthProvider` restores the session and exposes auth actions/notices.
- `RepositoryProvider` supplies the active `ResumeRepository` to React and
  updates the module singleton used by the Zustand autosave store.
- `ToastProvider` supplies user feedback used by dashboard/editor actions.

`App` is only a `RouterProvider`.

### 7.2 Routing and protection

`src/router.tsx`:

- `/` → protected `DashboardPage`.
- `/resume/:id` → protected `EditorPage`.
- `/login`, `/register` → public auth pages.
- `/session` → temporary auth check.
- `*` → `NotFoundPage`.

`ProtectedRoute` waits while auth status is `loading`. If the user is
unauthenticated, it attempts `restoreSession()` once; on failure it shows a
notice and navigates to `/login` with `replace: true`.

### 7.3 HTTP client and error model

`src/lib/apiClient.ts` is the single Axios boundary:

- One Axios instance owns the base URL (`/api/v1` by default,
  `VITE_API_BASE_URL`), `withCredentials`, and JSON request/response handling.
- A response interceptor normalizes failures into `ApiError` (`status: 0` for
  network failures). FastAPI `422` details become a top-level message and
  per-field `fieldErrors` for forms; Blob error bodies are decoded too.
- `apiRequestBlob` handles PDF downloads and extracts `Content-Disposition`
  filenames.
- The same interceptor owns access-token recovery: one shared refresh on `401`,
  then one retry of the original request. Refresh failure dispatches the
  session-expired event and rethrows. Login, registration, logout, and the
  refresh route opt out with `skipAuthRefresh`, so bad credentials never loop.

### 7.4 Repository abstraction

`src/data/repository.ts` defines the storage contract used by pages and the
store:

```ts
interface ResumeRepository {
  list(): Promise<ResumeSummary[]>
  get(id: string): Promise<ResumeDocument | null>
  create(input?: CreateResumeInput): Promise<CreatedResume>
  save(id: string, doc: ResumeDocument): Promise<ResumeSummary>
  rename(id: string, title: string): Promise<ResumeSummary>
  duplicate(id: string): Promise<CreatedResume>
  remove(id: string): Promise<void>
}
```

`ApiResumeRepository` is the production implementation:

- `list/get/create/save/rename/duplicate/remove` call `resumeApi`.
- Document reads (`get`, `create`, `duplicate`) run `migrateDocument`, so older
  stored documents are upgraded before reaching the editor.
- The backend `title` column is treated as authoritative and copied into
  `meta.title`; a stale stored `meta.title` does not override it.
- Create/duplicate generate unique titles by reading existing titles.
- `save` strips the repository-only `id` before persisting `content`.
- `get` returns `null` for `404`, allowing the editor to show a not-found state.

`activeRepository.ts` holds one shared instance. `RepositoryProvider` swaps it
when a different repository is supplied, keeping React consumers and the
module-scoped autosave queue aligned. Tests can use this seam without mocking
the HTTP transport everywhere.

### 7.5 Document model

`src/model/schema.ts` is the canonical client-side schema (`schemaVersion: 1`):

- `meta.title`
- `template.id` + options (`fontSize`, `margin`, `accent`)
- `sections[]`, discriminated by `shape`:
  - `header` — personal details and safe links.
  - `richtext` — rich-text body.
  - `entries` — titled entries with optional date ranges.
  - `bullets` — bullet items.
  - `grouped` — labelled groups of values.

The same shape is validated in two different places for two different reasons:

1. **Browser:** Zod validates editor state and JSON imports; field-level rules
   in `model/validation.ts` cover required fields, email, dates, and safe URLs.
2. **Backend export:** Pydantic in `document_validation.py` validates the same
   structure before LaTeX generation.

The CRUD routes intentionally validate only that `content` is a non-empty JSON
object. This lets the editor autosave in-progress documents, while export and
client export actions remain gated on full validity.

`model/migrate.ts` owns schema upgrades. It is keyed by the version being
upgraded _from_; today only version 1 exists, and the empty migration map keeps
the read path stable for future versions.

### 7.6 Editor state and autosave

`src/store/documentStore.ts` is the heart of the editor:

- Holds `status` (`idle/loading/ready/notFound/error`), `doc`, `saveStatus`
  (`saved/saving/dirty/error`), validation errors, selection, and undo/redo
  stacks.
- `mutate()` clones the current document, applies the update, pushes the
  previous document onto history (capped at 50), clears redo, re-runs
  validation, marks the state dirty, and schedules a save.
- `runValidation()` combines Zod issues with field-level rules and keys messages
  by section id.
- `runSave()` serializes writes through `activeRepository.save`. Only one save
  runs at a time; the newest edit made while a save is in flight is queued.
- `scheduleSave()` debounces writes by `AUTOSAVE_DEBOUNCE_MS` (800 ms).
- `flushSave()` clears the debounce, waits for an in-flight save, and performs
  any queued save. `EditorPage` calls it before in-app navigation and
  `beforeunload`.
- `loadResume()` waits for an in-flight save, resets history when switching
  resumes, and ignores stale responses from a previous id.
- Undo/redo also schedule saves, so history navigation persists.
- Autosave is not blocked by validation errors. Only export/JSON download is
  gated on `getValidatedDocument`.

The module-scoped timer/queue (`activeId`, `debounceTimer`, `inFlight`,
`queuedDocument`) is intentional: every editor action shares one save queue.

### 7.7 Dashboard

`DashboardPage` loads summaries through the repository and owns:

- Loading, empty, and error states.
- Debounced title search and sorting (`updated`, `created`, `title`).
- View preference persisted by `data/viewPreference`.
- Create blank/sample/import, rename, duplicate, delete, refresh, and JSON
  export.
- Navigation to `/resume/:id` after creation or selection.

Presentational pieces (`ResumeCard`, `ResumeRow`, `DashboardToolbar`,
`NewResumeDialog`, `EmptyState`) stay separate from these actions.

### 7.8 Editor and export

`EditorPage` loads the route id into the store, blocks in-app navigation while a
save is pending, flushes on `beforeunload`, and offers a retry toast on save
failure. `EditorShell` composes the top bar, form panel, preview, and JSON
editor.

`EditorTopBar` owns:

- Title editing (through the store).
- Save status and undo/redo.
- Template switching (`classic`/`modern`).
- JSON export from the validated document.
- PDF export through `resumeApi.exportPdf`, sending validated unsaved state and
  downloading the returned blob with the server filename or a local fallback.

---

## 8. Cross-cutting contracts

| Contract | Producer | Consumer | Notes |
|---|---|---|---|
| `/api/v1` prefix | `core/config.API_PREFIX` | Vite proxy, `apiClient` | Must stay aligned |
| `UserResponse` | `auth/schemas.py` | Auth pages, `AuthProvider` | `id`, `email`, `full_name` |
| `ResumeResponse` | `resumes/schemas.py` | `lib/resumes/api.ts` | `id`, `user_id`, `title`, `content`, timestamps |
| Resume document | `model/schema.ts` | Editor, repository, export validation | Versioned (`schemaVersion: 1`) |
| Auth cookies | `auth/routes.py` | Browser only | HttpOnly; never read by JS |
| Error body `{ detail }` | FastAPI | `ApiError` | `422` detail arrays become field errors |
| PDF filename | `export_service.py` | `apiRequestBlob` | `Content-Disposition` parsed by client |

---

## 9. Security boundaries

- **Password handling:** Argon2 via `pwdlib`; passwords are never logged or
  returned.
- **Token storage:** JWTs and refresh tokens live only in HttpOnly cookies;
  frontend storage contains only a non-secret session hint.
- **CSRF/same-origin:** cookie-authenticated mutations require a matching
  `Origin` when one is present.
- **Authorization:** every resume query is scoped to the authenticated user;
  cross-user and missing resources return `404`.
- **Input validation:** Pydantic validates auth and resume payloads; export
  validates the full document before LaTeX.
- **LaTeX injection:** no user-supplied LaTeX is compiled. Text is escaped and
  hrefs are allow-listed.
- **Compiler isolation:** temp directory, minimal environment, no shell, no
  shell escape, timeout, optional Docker network isolation and resource limits.
- **Error disclosure:** compiler diagnostics and paths are not returned;
  ownership failures use a generic message.
- **Frontend rendering:** links are validated; rich text is structured, not raw
  HTML.

---

## 10. Testing and CI

### Backend

`backend/tests` covers:

- Auth routes, schemas, security, JWT handling, refresh rotation/reuse, logout,
  same-origin checks, and protected routes.
- Resume routes, services, ownership security, schemas, and the export pipeline.
- Health and an E2E server launcher.

CI (`.github/workflows/ci.yml`) runs, from `backend/`:

```bash
poe migrate
poe migrate-test
poe test
poe lint
poe format-check
```

Tests use `TEST_DATABASE_URL`; the Playwright server forces an isolated SQLite
database (`apps/resumate/node_modules/.cache/resumate-e2e/e2e.db`) and refuses
non-SQLite or production URLs.

### Frontend

Unit/component tests live next to the code (`__tests__` directories) and cover
the API repository, autosave/store behavior, schema/migration/validation,
LaTeX generation, JSON editing, forms, downloads, and dashboard states.

Playwright (`apps/resumate/e2e`) starts the real FastAPI backend and Vite dev
server, then drives Chromium through the proxy to verify auth, session restore,
refresh rotation, resume CRUD/autosave, ownership isolation, export,
accessibility, and responsive layouts.

CI runs, from `apps/resumate/`:

```bash
npm run lint
npm run build
```

`npm run build` runs `tsc -b` before `vite build`, so it covers TypeScript
compilation. `npm test` and `npm run test:e2e` exist for local/CI expansion.

---

## 11. Known gaps and documentation drift

These are observed in the current source and worth tracking:

- **ATS/job analysis is not exposed.** The analysis router is commented out in
  `backend/app/api/router.py`.
- **Redis and Celery are declared but unused.** `core/redis.py` and
  `core/celery_app.py` create clients/apps, but no request path or task uses
  them yet.
- **No refresh-token cleanup job.** Expired/revoked rows remain until a future
  maintenance task replaces them.
- **`is_active` is not checked at login.** It is enforced by the resume
  dependency and by the users profile/preferences/password routes, so an
  inactive user can still authenticate but cannot use protected data routes.
- **Profile editing, direct password change, and appearance preferences are
  implemented** in `modules/users`. Email remains read-only, and no email-based
  password reset exists.
- **Templates are database-backed.** `modules/templates` seeds `minimal-ats`,
  `professional`, and `technical` idempotently; the frontend maps slugs to React
  components so no executable template code is stored in the database.
- **Stale doc statements corrected in this pass:** older lines claiming PDF
  export was not registered have been updated. If other docs disagree with the
  source, prefer the source.
- **`Resume.content` uses `dict[str, any]`** in `models.py` (builtin `any`, not
  `typing.Any`). It works with the JSON column but is not a precise annotation.
- **`ResumeAccessError.ensure_user_owns_resume`** is an unused, malformed helper
  in `resumes/security.py`; the active check is `ensure_resume_owner`.

---

## 12. Tracing the system with graphify

The generated graph is local and gitignored. When it exists:

```bash
graphify query "How does a resume request flow from browser to database?"
graphify path "AuthProvider" "get_current_user"
graphify explain "useDocumentStore"
```

Artifacts:

- `graphify-out/GRAPH_REPORT.md` — summary, god nodes, community hubs.
- `graphify-out/graph.html` — interactive visualization.
- `graphify-out/wiki/index.md` — one article per community.
- `graphify-out/graph.json` — GraphRAG-ready nodes/edges.

The graph is a navigation aid; this document and the source remain authoritative
for exact behavior.
