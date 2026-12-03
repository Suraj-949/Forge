# Backend — Architecture

How the Express API is built. CommonJS, modular monolith, one database.

Related:

- [`../../DOMAIN.md`](../../DOMAIN.md) — shared vocabulary and invariants
- [`BUSINESS-LOGIC.md`](./BUSINESS-LOGIC.md) — server-enforced rules
- [`GOAL-WORKFLOW.md`](./GOAL-WORKFLOW.md) — entity relationships and derived progress
- [`../../my-app/docs/ARCHITECTURE.md`](../../my-app/docs/ARCHITECTURE.md) — the client
- [`../../README.md`](../../README.md) · [`../../ROADMAP.md`](../../ROADMAP.md)

---

## 1. System Overview

```text
┌─────────────────────────────────────────────────────────────┐
│  CLIENT — React 19 + Vite 8 (SPA)                           │
│  Pages/Routes ──► Components ──► Hooks ──► Axios            │
└──────────────────────────────┬──────────────────────────────┘
                               │  HTTPS / JSON
                               │  Authorization: Bearer <access>
                               │  Cookie: refreshToken (httpOnly)
┌──────────────────────────────▼──────────────────────────────┐
│  SERVER — Node.js + Express 5 (modular monolith)            │
│  Middleware ──► Routes ──► Controllers ──► Prisma Client     │
│  dotenv ──► process.env                                     │
└──────────────────────────────┬──────────────────────────────┘
                               │  Prisma Client
┌──────────────────────────────▼──────────────────────────────┐
│  PostgreSQL — tables: users, tasks (+ goals, habits, …)        │
└─────────────────────────────────────────────────────────────┘
```

**One deployable backend, one static frontend bundle, one database.** No microservices, no
message queue, no shared database between services. A modular monolith is the right shape
at this scale; the boundaries below exist so the code stays navigable and so extracting a
service later stays possible rather than painful.

---

## 2. Repository Layout

```text
backend/
├── server.js                     # process bootstrap, graceful shutdown
├── .env / .env.example
└── src/
    ├── app.js                    # middleware chain + route mounting
    ├── db/
    │   └── db.js                 # Prisma connection + shutdown
    ├── middleware/
    │   ├── auth.middleware.js        # Bearer verification
    │   ├── rateLimit.middleware.js   # auth + API limits
    │   ├── csrf.middleware.js        # origin check on cookie requests
    │   └── requestId.middleware.js   # request correlation
    ├── constants/
    │   └── index.js               # shared enums + length/range limits
    +-- prisma/schema.prisma    # PostgreSQL tables, relations, constraints and indexes
    ├── controllers/               # auth, task, goal, milestone, project, habit
    ├── routes/                    # one router per domain, mounted in app.js
    ├── services/
    │   ├── streak.service.js      # per-user streak from Task.completedAt
    │   ├── habit.service.js       # streaks over scheduled occurrences
    │   ├── recurrence.service.js  # advance a rule, materialise the next task
    │   ├── stats.service.js       # dashboard aggregates
    │   ├── goal.service.js        # progress derived from milestones
    │   └── ownership.service.js   # one place the tenancy guards live
    └── utils/
        ├── tokens.js             # sign/verify, token types
        ├── http.js               # ApiError, asyncHandler, Prisma update data
        ├── dates.js              # local calendar helpers, shared by the services
        ├── taskValidation.js     # task payload validation, local-noon dates
        ├── entityValidation.js   # goal/milestone/project/habit validation
        ├── response.js           # response envelope
        └── logger.js             # structured, redacting JSON logger
```

**`constants/index.js` holds request-level enum and limit values.** The Prisma schema defines
the stored fields and relations; `taskValidation.js` checks incoming values before writes.

**`utils/dates.js` exists so the day boundary is defined once.** The streak buckets
completions by calendar day, the habit cadence buckets them by period, and recurrence
advances a deadline — three features that would otherwise each grow their own idea of
"which day is this", and disagree the first time a DST transition made a day 23 or 25
hours long.

---

## 3. Layering

Requests flow strictly downward. A layer may only call the one directly below it.

| Layer | Responsibility | Must NOT |
|---|---|---|
| **Middleware** | Cross-cutting: auth, rate limits, CORS, CSRF, request IDs, parsing | Contain business logic |
| **Routes** | Map method + path to a controller. Declare middleware order | Contain logic or queries |
| **Controllers** | Read/validate input, call Prisma Client, shape the response | Contain reusable domain logic |
| **Services** ✅ | Domain logic, multi-model operations, Prisma queries | Touch `req` / `res` |
| **Utils** | Pure functions with no I/O | Import anything from the rest of the app |

**The controller layer stays thin.** Validation lives in `utils/taskValidation.js` and
`utils/entityValidation.js`. Logic that spans multiple tables — streaks,
recurrence, habit cadences, goal progress, the tenancy guards — lives in a service, so a
controllers and services issue Prisma Client queries.

### Module Organisation — deferred

The plan was to reorganise into vertical domain modules (`src/modules/tasks/…` with the
routes, controller, service, validator and model together). Phase 2 was delivered against
the existing flat layout instead, because the split is a pure refactor: it moves files
without changing behaviour, and doing it in the same pass as the new services would have
made every diff harder to review. Worth doing before Phase 3, not during it.

---

## 4. Request Lifecycle

```text
request
  → helmet              security headers
  → cors                origin allowlist, credentials
  → cookies             parses refreshToken
  → express.json()      body parsing (1mb limit)
  → requestId           correlation id, echoed in the response header
  → apiLimiter          300 requests per window
  → /api/health         unauthenticated liveness check
  → csrfGuard           origin verification, cookie-bearing writes only
  → route match
      → authLimiter     10 attempts / 15 min on register + login
      → authMiddleware  verifies Bearer token, sets req.user
      → controller
          → model
      → response
  → 404 handler         unmatched route
  → error handler       converts thrown errors → envelope
```

`app.js` owns this chain and nothing else.

---

## 5. Authentication Flow

```text
REGISTER / LOGIN
  ├─ validate + normalise input
  ├─ bcrypt.compare (or hash on register)
  ├─ sign access token   { id, type: 'access' }  15m
  ├─ sign refresh token  { id, type: 'refresh' }  7d
  ├─ Set-Cookie: refreshToken  httpOnly, secure in prod, sameSite per env
  └─ respond { ok: true, data: { user, accessToken } }

REQUEST TO A PROTECTED ROUTE
  ├─ Authorization: Bearer <access>
  ├─ verifyAccessToken → rejects if type ≠ 'access', expired, or bad signature
  ├─ req.user = decoded.id
  └─ handler

ACCESS TOKEN EXPIRED → 401
  └─ client interceptor POSTs /auth/refresh-token
       ├─ verifyRefreshToken (cookie only, no body)
       ├─ new access token issued, old refresh token reused
       └─ client replays the original request

LOGOUT
  ├─ POST /auth/logout
  └─ Clear-Cookie: refreshToken
```

**Two invariants this design enforces:**

1. A refresh token can never be used as an access token, because `verifyAccessToken`
   rejects any token whose `type` claim is not `access`.
2. `req.user` is only ever set by verified middleware, never from a request body or query
   parameter. Every ownership-scoped query filters on `req.user`.

---

## 6. Response Envelope

Every endpoint returns one shape. The client unwraps it once, in a response interceptor.

```json
{ "ok": true, "data": { "task": { "…": "…" } } }
```

```json
{ "ok": false, "message": "Title is required", "details": ["…"] }
```

| Status | Meaning |
|---|---|
| `400` | Invalid input, with per-field `details` |
| `401` | Missing, malformed, expired, or wrong-type token |
| `403` | Origin rejected by the CSRF guard |
| `404` | Not found, **or** belongs to another user |
| `429` | Rate limit exceeded |
| `500` | Server fault, logged with details and serialised as a generic message |

**A `404` is returned instead of `403` when a resource exists but belongs to another user.**
Returning `403` would confirm the id exists, which is an enumeration vector.

Internal errors are logged server-side and never serialised. The logger redacts token-like
values before writing, satisfying I-9.

---

## 7. CSRF Protection

The refresh token is a cookie, so a cross-site form POST to a cookie-using endpoint would be
sent by the browser automatically. `sameSite: 'lax'` blocks most of these, but that is a
browser policy rather than an application control — older browsers ignore it, and it says
nothing about same-site subresource attacks.

The guard verifies the `Origin` header, falling back to `Referer`. A cross-site attacker can
make a browser *send* a request, but cannot forge the origin it sends from a page they do not
control.

The check runs only when a `refreshToken` cookie is present, so unauthenticated endpoints are
untouched and non-browser API clients keep working. Full rationale is in R-CSRF-1…3.

---

## 8. Data Layer Conventions

- **Ownership scoping** — every query filters on `req.user`; no endpoint accepts a user id
  from the client.
- **Derived over stored** — anything computable is computed on read. A Goal therefore has no
  `progress` field at all, and a Habit stores completion rows rather than a streak counter.
- **Index what you query** — `tasks.userId`, and the compound `{ userId, dateCreated }` that
  backs the list sort. Phase 2.1 adds `{ userId, category }`, `{ userId, tags }`,
  `{ userId, projectId }` and `{ userId, goalId }` for the dashboard filters.
- **Tenancy in one place per row** — `userId` is on Goal, Project and HabitCompletion;
  Milestone has none and reaches its owner through `goalId`. A second copy is a second thing
  to keep in step.
- **Dates are stored as UTC `Date`.** Deadlines arrive as `YYYY-MM-DD` and are anchored at
  **local noon** on write so no timezone conversion can move the calendar date.
- **Enums are validated centrally** in `taskValidation.js` and declared in `prisma/schema.prisma`,
  and both now import the values from `constants/index.js` so the two layers cannot drift.
- **A unique index carries the invariant it names.** `{ habitId, date }` is unique: a habit
  ticked twice in one day would otherwise store two rows and inflate its own streak.
- **Coercion belongs in the validator, not the schema.** `HabitCompletion.date` is a plain
  `Date` in the model; anchoring to local noon is `taskValidation`'s job.

---

## 9. Configuration

Environment is validated at boot and fails fast, rather than letting `undefined` reach
`jwt.sign`. `connectDB()` calls `assertEnv()` before opening a connection, so a missing or
undersized `JWT_SECRET` fails at boot rather than on the user's first login.

### Backend

Templates: `backend/.env.example`. Copy to `.env`; both are covered by `.gitignore`.

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `JWT_SECRET` | yes | HMAC secret for all tokens, minimum 32 characters |
| `NODE_ENV` | in prod | Drives cookie security flags and log level |
| `PORT` | no | Defaults to `3000`. Injected by most PaaS platforms |
| `HOST` | no | Defaults to `0.0.0.0`. Must stay `0.0.0.0` behind a proxy |
| `CORS_ORIGINS` | in prod | Comma-separated allowlist, also read by the CSRF guard |
| `LOG_LEVEL` | no | `error` \| `warn` \| `info` \| `debug`. Defaults to `info` |
| `SEED_USERNAME` | no | Seed script only. Defaults to `demo` |
| `SEED_EMAIL` | no | Seed script only. Defaults to `demo@planner.local` |
| `SEED_PASSWORD` | no | Seed script only. Defaults to `demo1234` |

### Frontend

Template: `my-app/.env.example`, copied to `.env`. Only `VITE_`-prefixed variables reach
the browser bundle.

| Variable | Purpose |
|---|---|
| `VITE_BASE_BACKEND_URL` | API origin or base URL; the client appends `/api` when needed |

Because Vite inlines `VITE_*` at **build** time, changing this needs a rebuild, not a
restart. Everything else in this table is a secret-free public value by design; secrets
live only in backend variables.

`CORS_ORIGINS` is read in two places — the CORS layer and the CSRF guard. Both resolve it
the same way. Deduplicating that into one module is a reasonable Phase 2 cleanup.

---

## 10. Verification

Automated tests have been removed by project choice. CI runs frontend lint/build, dependency audit, and a backend Docker image build.

## 11. Deployment Topology

```text
┌────────────────┐      ┌─────────────────┐      ┌──────────────┐
│ Static host    │      │ Node host       │─────►│ PostgreSQL      │
│ (Vercel/Netlify│─────►│ (Render/Railway)│      │ (PostgreSQL)      │
└────────────────┘      └─────────────────┘      └──────────────┘
```

`render.yaml` at the repository root provisions a Docker API service and a static frontend.
Set `DATABASE_URL` to the PostgreSQL connection string before the first deploy.

### Image

`backend/Dockerfile` is a two-stage build. It must be built from the **repository root**:

```bash
docker build -f backend/Dockerfile -t planner-api .
```

The root is required because npm workspaces resolve every package from the root lockfile.
Building from `backend/` would resolve fresh versions on each build and could drift from
what CI builds. `.dockerignore` sits at the repository root for the same reason — Docker
reads it from the build context, not from the Dockerfile's directory.

The image runs as the unprivileged `node` user, declares a `HEALTHCHECK` against
`/api/health`, and uses exec form so `node` is PID 1 and receives `SIGTERM`, which the
graceful shutdown handler needs in order to close the PostgreSQL connection.

### Production requirements

- `NODE_ENV=production` — enables `secure` cookies and cross-origin `sameSite` settings
- `CORS_ORIGINS` set to the actual frontend host. CORS is never hardcoded.
- `JWT_SECRET` from the platform secret store, never committed
- `DATABASE_URL` with TLS and an allow-listed database host
- HTTPS terminated at both hosts — the `Secure` cookie flag requires it

### Deployment checks

Automated post-deployment checks are not included. Configure the API's database URL,
frontend origin, and HTTPS settings in the hosting environment.

It inspects headers only. Whether a browser actually *stores* the cookie still needs the
manual check: log in from a real browser, confirm no cookie error in the console, then
hard-reload and confirm the session survives the access token expiring.

---

## 12. Naming Conventions

| Concern | Convention | Example |
|---|---|---|
| Files | kebab-case, singular | `auth.middleware.js` |
| Models | Singular PascalCase | `prisma/schema.prisma` |
| Handlers | Verb + noun | `createTask`, `getTasks` |
| Boolean fields | `is` / `has` prefix | `isArchived` |
| Constants | `SCREAMING_SNAKE` | `TOKEN_TYPES` |

Fix inconsistencies on touch, not in a sweep.
