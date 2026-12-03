# Forge

Forge is a full-stack productivity app for turning tasks into meaningful progress. It combines task management with goals, projects, habits, weekly planning, a calendar, focus sessions, and progress summaries.

## What Forge includes

- Task creation, editing, status and priority controls, search, filters, and list/board/calendar views
- Goals, milestones, and projects linked to tasks
- Habit tracking with weekly and historical progress
- Weekly Plan and calendar views
- Pomodoro focus timer
- Dashboard summaries for tasks, focus, streaks, goal progress, and weekly productivity
- Account settings, profile management, theme selection, and in-app notifications
- JWT authentication with refresh-token cookies

The landing page separates available features from planned features. See [`docs/ROADMAP.md`](docs/ROADMAP.md) for the current roadmap.

## Documentation

All project documentation is collected in [`docs/`](docs/).

| Document | Contents |
|---|---|
| [`docs/DOMAIN.md`](docs/DOMAIN.md) | Shared concepts, data principles, and invariants |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Available features and planned product evolution |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Render and manual deployment instructions |
| [`docs/BACKEND-ARCHITECTURE.md`](docs/BACKEND-ARCHITECTURE.md) | Express API, Prisma, PostgreSQL, configuration, and deployment |
| [`docs/BACKEND-BUSINESS-LOGIC.md`](docs/BACKEND-BUSINESS-LOGIC.md) | API validation and server-side rules |
| [`docs/FRONTEND-ARCHITECTURE.md`](docs/FRONTEND-ARCHITECTURE.md) | React app structure, routing, and client architecture |
| [`docs/FRONTEND-BUSINESS-LOGIC.md`](docs/FRONTEND-BUSINESS-LOGIC.md) | Client behavior, auth state, dates, and UI rules |

## Technology

| Area | Stack |
|---|---|
| Frontend | React 19, Vite, React Router, Tailwind CSS, Axios, Lucide |
| Backend | Node.js, Express 5, Prisma ORM |
| Database | PostgreSQL |
| Authentication | Short-lived JWT access tokens and httpOnly refresh-token cookies |
| Hosting blueprint | Render (`render.yaml`) |

## Repository layout

```text
Forge/
├── backend/                 # Express API and Prisma schema/migrations
├── my-app/                  # React application
├── docs/                    # Project documentation
├── .github/workflows/       # CI workflows
├── render.yaml              # Render services blueprint
├── package.json             # npm workspaces and root scripts
└── README.md
```

## Local setup

### Prerequisites

- Node.js 22 or newer
- npm
- PostgreSQL

### Install dependencies

Run once from the repository root:

```bash
npm ci
```

### Configure environment

Copy the templates:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item my-app/.env.example my-app/.env.local
```

Set `DATABASE_URL` in `backend/.env` to your PostgreSQL connection string, and set a random `JWT_SECRET` of at least 32 characters. For local development, `my-app/.env.local` should point to `http://localhost:3000` with `VITE_BASE_BACKEND_URL`.

Example local database URL (use the database name and credentials you created):

```env
DATABASE_URL=postgresql://forge:your-password@127.0.0.1:5432/forge?schema=public
```

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Apply committed Prisma migrations from the repository root:

```bash
npm run db:migrate --workspace backend
```

Generate the Prisma client if needed:

```bash
npm run db:generate --workspace backend
```

See [`docs/BACKEND-ARCHITECTURE.md`](docs/BACKEND-ARCHITECTURE.md) for the full environment-variable reference and deployment notes.

### Run locally

Start the API and frontend together:

```bash
npm run dev
```

The API listens on port `3000` by default and Vite on port `5173`. You can also start them separately:

```bash
npm run dev:api
npm run dev:web
```

### Useful commands

```bash
npm run lint       # Frontend ESLint
npm run build      # Frontend production build
npm run verify     # Lint and build
npm run start      # Start the backend
npm run seed       # Seed the configured database
```

Automated tests are not part of this project. CI currently checks lint, build, dependency audit, and the backend image build.


## Contributing

Forge is open source, and contributions are welcome. To make a change:

1. Fork the repository and clone your fork.
2. Create a focused branch, for example `fix/task-filter` or `docs/deployment-guide`.
3. Follow the [local setup](#local-setup), configure PostgreSQL and environment files, and install dependencies with `npm ci`.
4. Make a focused change. For behavior changes, update the relevant documentation in `docs/`; for database changes, include a Prisma migration.
5. Run the available checks before opening a pull request:

   ```bash
   npm run lint
   npm run build
   npm audit --audit-level=high
   ```

   The repository currently has no automated test suite, so include clear manual verification steps in your pull request when relevant.
6. Open a pull request against `main`. Describe the problem, your change, how you verified it, and any migration or configuration impact. Link the related issue if one exists.

Keep pull requests focused, preserve existing UI and API conventions, and never commit credentials, `.env` files, user data, or generated build output. If you are unsure about a larger feature or breaking change, open an issue first to discuss the approach.

## Deployment

The repository includes a Render blueprint. Before deploying, configure a PostgreSQL database and provide its connection URL as `DATABASE_URL`. The blueprint builds the API and static frontend as separate services. `VITE_BASE_BACKEND_URL` is embedded into the frontend at build time, so changing the API URL requires a frontend rebuild.

Keep credentials and secrets in the hosting provider's environment settings; never commit `.env` files. Read [`docs/BACKEND-ARCHITECTURE.md`](docs/BACKEND-ARCHITECTURE.md) for required production variables, migrations, and health-check details.




