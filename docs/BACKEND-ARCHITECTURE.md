# Forge backend architecture

The backend is a Node.js and Express 5 REST API. Prisma is the database access layer and PostgreSQL is the only application database.

Related: [domain guide](DOMAIN.md) · [backend rules](BACKEND-BUSINESS-LOGIC.md) · [frontend architecture](FRONTEND-ARCHITECTURE.md) · [root setup guide](../README.md)

## Request path

```text
Browser → Express middleware → authenticated route → controller/service → Prisma Client → PostgreSQL
```

The backend uses CommonJS. `backend/server.js` validates runtime configuration, connects Prisma, starts the HTTP server, and handles shutdown. `backend/src/app.js` configures middleware and mounts routes.

## Code layout

```text
backend/
├── prisma/
│   ├── schema.prisma       # PostgreSQL models and relations
│   └── migrations/         # committed database migrations
├── server.js               # startup and graceful shutdown
└── src/
    ├── app.js              # middleware and route mounting
    ├── db/db.js            # Prisma client lifecycle and env checks
    ├── routes/             # auth, tasks, goals, milestones, projects, habits, pages
    ├── controllers/        # HTTP input/output and Prisma operations
    ├── services/           # shared domain operations and derived progress
    ├── middleware/         # auth, rate limits, CSRF, request IDs
    ├── constants/          # API enums and validation limits
    ├── utils/              # tokens, dates, validation, errors, logging
    └── scripts/seed.js     # optional development seed data
```

Controllers and services use Prisma Client; there are no Mongoose models. The Prisma schema and migrations define persisted structure. Request validators under `src/utils/` define accepted API payloads.

## API areas

The API mounts authentication and user-owned resources under `/api`. Route modules live in `src/routes/`; they cover authentication, tasks, goals, milestones, projects, habits, Pages, and dated Journal entries. The health endpoint is `/api/health`.

Protected routes obtain the user identity from a verified access token. Queries and writes for owned records must include that user scope. Prisma relations connect goals, milestones, projects, tasks, habits, and completions.

## Database workflow

Set `DATABASE_URL` to a PostgreSQL connection string before starting the backend. Apply committed migrations with:

```bash
npm run db:migrate --workspace backend
```

Generate Prisma Client after schema/dependency changes with:

```bash
npm run db:generate --workspace backend
```

Do not edit a deployed database by hand as the normal schema workflow. Add a Prisma migration, commit it, and apply it to each environment. Migration files stay in `backend/prisma/migrations/`; they are source-controlled database history, not environment files.

## Authentication and security

- Access tokens authorize API requests; refresh tokens are sent in an httpOnly cookie.
- The frontend refresh interceptor retries an expired access-token request once.
- Register/login are rate limited. Cookie-bearing requests are checked against configured origins.
- Helmet, CORS configuration, request IDs, and structured log redaction are configured in the API.
- Password hashes, JWT secrets, and database credentials must not be returned or logged.

## Environment variables

The template is `backend/.env.example`. Keep real values in an ignored `.env` locally or the hosting provider's secret settings.

| Variable | Required | Purpose |
|---|---:|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Prisma. |
| `JWT_SECRET` | Yes | Secret for signing tokens; provide at least 32 random characters. |
| `NODE_ENV` | Production | Enables production cookie and runtime behavior. |
| `PORT` | No | HTTP port; defaults to 3000 and is commonly injected by the host. |
| `HOST` | No | Bind address; defaults to `0.0.0.0` for container hosting. |
| `CORS_ORIGINS` | Production | Comma-separated browser origins allowed to call the API. |
| `LOG_LEVEL` | No | Structured log threshold (`error`, `warn`, `info`, or `debug`). |

The frontend template is `my-app/.env.example`. `VITE_BASE_BACKEND_URL` is public and compiled into the bundle at build time; never put secrets in `VITE_*` variables.

## Deployment

The root `render.yaml` describes a Docker API service and a static frontend. The API requires PostgreSQL, `DATABASE_URL`, and `JWT_SECRET`; the frontend needs the API's public URL at build time. Deploying new schema changes requires applying the committed Prisma migrations.

Build the API image from the repository root so npm workspaces and the root lockfile are available:

```bash
docker build -f backend/Dockerfile -t forge-api .
```

CI runs frontend lint/build, dependency audit, and a backend image build. The project intentionally has no automated test suite.
