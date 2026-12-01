# Planner — Task Management App

A full-stack task planner with authentication, task CRUD, progress tracking, streaks, and
a Pomodoro timer. Built as a two-package repo: an Express + PostgreSQL REST API and a
React single-page client.

> **Status note**
> The codebase is a to-do app. It is planned to grow into a productivity and execution
> platform — see [`ROADMAP.md`](./ROADMAP.md). Nothing in the roadmap has been implemented
> yet beyond the Phase 1 security and correctness work. This README documents the code that
> actually exists.

## Documentation

Documentation is split by the area it describes, so each file has one audience and one owner.

| Document | Contents |
|---|---|
| [`README.md`](./README.md) | This file — current state, setup, API, models, known issues |
| [`ROADMAP.md`](./ROADMAP.md) | Five-phase build plan |
| [`DOMAIN.md`](./DOMAIN.md) | Shared glossary, derive-never-store principle, enums, invariants |
| [`backend/docs/ARCHITECTURE.md`](./backend/docs/ARCHITECTURE.md) | Express layering, request lifecycle, auth flow, envelope, deployment |
| [`backend/docs/BUSINESS-LOGIC.md`](./backend/docs/BUSINESS-LOGIC.md) | Server-enforced rules: auth, tasks, dates, validation |
| [`backend/docs/GOAL-WORKFLOW.md`](./backend/docs/GOAL-WORKFLOW.md) | Goal, milestone, project, task links and progress behavior |
| [`my-app/docs/ARCHITECTURE.md`](./my-app/docs/ARCHITECTURE.md) | React layering, axios layer, state, routing, design system |
| [`my-app/docs/BUSINESS-LOGIC.md`](./my-app/docs/BUSINESS-LOGIC.md) | Client validation parity, auth state, rendering rules, known gaps |

**Start here:**

| You are | Read |
|---|---|
| Working on the API, Prisma schema, or middleware | `backend/docs/ARCHITECTURE.md` |
| Writing a controller or validator | `backend/docs/BUSINESS-LOGIC.md` |
| Working on components, routing, or state | `my-app/docs/ARCHITECTURE.md` |
| Building a form or a view | `my-app/docs/BUSINESS-LOGIC.md` |
| Unsure what a term means | `DOMAIN.md` |

**The backend is authoritative.** Every rule described as "server-enforced" holds at the API
boundary regardless of what the client sends. The split makes that visible in the structure:
`backend/docs/BUSINESS-LOGIC.md` documents what the server guarantees,
`my-app/docs/BUSINESS-LOGIC.md` documents what the client mirrors for fast feedback and where
that mirror currently disagrees.

**Why `DOMAIN.md` is separate.** The glossary, the derive-never-store principle, the enum
values, and the invariants apply to both sides. Restating them in a backend file and a
frontend file guarantees they drift, which is the exact failure these documents exist to
prevent. So they live once, and both sides link to them.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4, Axios, lucide-react |
| Backend | Node.js, Express 5, Prisma, jsonwebtoken, bcrypt, cookie-parser, dotenv, cors, helmet, express-rate-limit |
| Database | PostgreSQL |
| Auth | JWT access token in `localStorage` + refresh token in an httpOnly cookie |

Two separate npm packages, no monorepo tooling and no root `package.json` yet.

---

## 📁 Project Structure

```text
planner/
├── package.json                   # npm workspaces + dev/build/seed/verify scripts
├── package-lock.json
├── .gitignore
├── .dockerignore                  # Read from the build context (repo root)
├── render.yaml                    # Render blueprint: API + static frontend + seed job
├── README.md
├── ROADMAP.md
├── DOMAIN.md                      # Shared glossary, principles, enums, invariants
├── .github/workflows/ci.yml       # Lint, build, audit, image build
│
├── backend/                       # Express REST API (CommonJS)
│   ├── server.js                  # Entry point — connects DB, listens on PORT
│   ├── Dockerfile                 # Two-stage build; build from the repo root
│   ├── .env / .env.example        # gitignored / committed
│   ├── docs/                      # Backend architecture + business rules
│   │   ├── ARCHITECTURE.md
│   │   └── BUSINESS-LOGIC.md
│   └── src/
│       ├── app.js                # Middleware chain + route mounting
│       ├── db/
│       │   └── db.js             # Prisma connection + env validation
│       ├── constants/
│       │   └── index.js          # shared enums + limits used by API validation and queries
│       │                         # the validators so the two layers cannot drift
│       ├── utils/
│       │   ├── tokens.js         # JWT sign/verify, access vs refresh type separation, cookies
│       │   ├── taskValidation.js  # Task payload rules + local-noon deadline parsing
│       │   ├── entityValidation.js# Goal/milestone/project/habit payload rules
│       │   ├── dates.js          # Local calendar helpers — the one definition of a day
│       │   ├── response.js       # { ok, data } envelope helpers + errorResponse
│       │   ├── http.js           # ApiError + asyncHandler
│       │   └── logger.js         # Structured JSON logger with redaction
│       ├── services/
│       │   ├── streak.service.js     # Per-user streak derived from completedAt
│       │   ├── habit.service.js      # Streaks over scheduled occurrences
│       │   ├── recurrence.service.js # Advance a rule, materialise the next task
│       │   ├── stats.service.js      # Dashboard aggregates, 0 not NaN when empty
│       │   ├── goal.service.js       # Progress derived from milestones
│       │   └── ownership.service.js  # The one place tenancy guards live
│       ├── prisma/schema.prisma  # PostgreSQL models, relations, constraints and indexes
│       ├── controllers/
│       │   ├── auth.controller.js    # register, login, refreshToken, logout
│       │   ├── task.controller.js    # create, fetch, stats, streak, update, delete
│       │   ├── goal.controller.js    # CRUD + derived progress
│       │   ├── milestone.controller.js # CRUD + complete/reopen
│       │   ├── project.controller.js # CRUD + archive/restore
│       │   └── habit.controller.js   # CRUD + tick + history
│       ├── routes/
│       │   ├── auth.routes.js    # /api/auth/*
│       │   ├── task.routes.js    # /api/tasks/*
│       │   ├── goal.routes.js    # /api/goals/*
│       │   ├── milestone.routes.js # /api/milestones/*
│       │   ├── project.routes.js # /api/projects/*
│       │   └── habit.routes.js   # /api/habits/*
│       ├── middleware/
│       │   ├── auth.middleware.js     # Bearer token → req.user (RFC 7235 scheme)
│       │   ├── rateLimit.middleware.js# auth + API limits
│       │   ├── csrf.middleware.js    # origin check on cookie requests
│       │   └── requestId.middleware.js# request correlation
│       └── scripts/
│           ├── seed.js           # npm run seed — idempotent demo data
│
└── my-app/                       # React client (ESM)
    ├── .env / .env.example
    ├── vite.config.js            # react + @tailwindcss/vite plugins
    ├── docs/                     # Frontend architecture + business rules
    │   ├── ARCHITECTURE.md
    │   └── BUSINESS-LOGIC.md
    └── src/
        ├── main.jsx              # BrowserRouter + AuthProvider
        ├── App.jsx               # Route table (12 guarded pages + 2 legacy redirects)
        ├── AuthProvider.jsx      # Auth context, backed by token expiry
        ├── PrivateRoute.jsx      # Client-side route guard
        ├── axiosInstance.js      # Axios + auth/refresh interceptors + envelope unwrap
        ├── index.css             # @import "tailwindcss" + @theme design tokens
        ├── context/AuthContext.js # Context object, split from the provider
        ├── constants/
        │   ├── navigation.js     # Routes, PAGE_TITLES, titleForPath
        │   ├── taskMeta.js       # Task enums, labels, recurrence helpers
        │   ├── goalMeta.js       # Goal statuses, progress tone
        │   ├── habitMeta.js      # Cadences, target bounds
        │   └── projectMeta.js    # Project colour palette
        ├── hooks/
        │   ├── useAuth.js
        │   ├── useResource.js    # One async resource: isLoading / error / data
        │   ├── useTasks.js       # Tasks, task, streak, stats, mutations
        │   ├── useGoals.js       # Goals + milestones
        │   ├── useProjects.js
        │   └── useHabits.js      # Habits + per-habit history
        ├── services/             # One module per domain; no axios outside http.js
        │   ├── http.js           # toQuery + get/post/put/patch/del
        │   ├── tasks.js
        │   ├── goals.js
        │   ├── milestones.js
        │   ├── projects.js
        │   └── habits.js
        ├── pages/
        │   ├── DashboardPage.jsx # Overdue/today/streak at a glance
        │   ├── TasksPage.jsx     # Server-side search, filter, sort, pagination
        │   ├── TaskDetailPage.jsx
        │   ├── ProjectsPage.jsx / ProjectDetailPage.jsx
        │   ├── GoalsPage.jsx / GoalDetailPage.jsx
        │   ├── HabitsPage.jsx
        │   ├── PlannerPage.jsx   # Mon–Sun week grid
        │   ├── CalendarPage.jsx  # Month grid + selected-day drawer
        │   ├── FocusPage.jsx     # Pomodoro timer (survives reload)
        │   ├── AnalyticsPage.jsx # Windowed aggregates + status mix
        │   └── NotFound.jsx
        ├── components/
        │   ├── layout/           # AppShell, Sidebar, Header
        │   ├── tasks/            # Filters, TaskList, TaskRow, TaskFormPanel
        │   ├── ui/               # Badge, Button, Checkbox, ConfirmDialog,
        │   │                     # EmptyState, Input, Label, LoadingRow, Modal,
        │   │                     # Notice, ProgressBar, StatCard
        │   └── Register.jsx      # Combined sign-up / login screen
        └── utils/
            ├── dates.js          # Local day keys, daysBetween, getReminder
            ├── taskAdapter.js    # API task → view task
            └── jwt.js            # Decode exp claim
```

---

## ⚙️ Setup

### Prerequisites

* Node.js 22+
* A running PostgreSQL instance

### Install

This is an npm-workspaces repository, so install **once at the root** rather than in each
package:

```bash
npm install
```

### Configure

Two files, both gitignored. Copy the templates:

```bash
cp backend/.env.example backend/.env
cp my-app/.env.example my-app/.env
```

`backend/.env` needs at least:

```env
DATABASE_URL=postgresql://planner:password@127.0.0.1:5432/planner?schema=public
JWT_SECRET=your-long-random-secret-at-least-32-chars
```

Generate a suitable secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Create a PostgreSQL database named `planner`, then apply the Prisma migration:

```bash
cd backend
npm run db:migrate
```

`my-app/.env` needs:

```env
VITE_BASE_BACKEND_URL=http://localhost:3000/api
```

Full variable reference: `backend/docs/ARCHITECTURE.md` §9.

### Run

```bash
npm run dev      # API on :3000 and Vite on :5173, together
```

Individually:

```bash
npm run dev:api  # backend only
npm run dev:web  # frontend only
```

Vite serves on **5173**, which must be listed in `CORS_ORIGINS` on the backend. Both
`http://localhost:5173` and `http://127.0.0.1:5173` are needed — a browser treats them as
different origins.

### Seed demo data

```bash
npm run seed
```

Creates a `demo` user and a spread of tasks, and prints the credentials. It replaces that
user's tasks on each run rather than duplicating them. Point `DATABASE_URL` somewhere you do
not mind before running it.

### Verify

```bash
npm run verify    # lint + build
```

Automated tests are not included in this project.

---

## 🔐 Authentication

| Token | Lifetime | Storage | Transport |
|---|---|---|---|
| Access | 15 minutes | `localStorage.accessToken` | `Authorization: Bearer <token>` |
| Refresh | 7 days | `refreshToken` cookie (httpOnly) | Sent automatically with credentials |

Every token carries a `type` claim (`access` or `refresh`). `verifyAccessToken` rejects a
refresh token, so a stolen refresh cookie cannot be replayed as an access token.

**Sign-in** accepts either a username or an email, and returns one identical error for an
unknown account and a wrong password so the endpoint cannot be used to enumerate accounts.

**Automatic refresh** is handled by the Axios response interceptor: on a `401` it calls
`/auth/refresh-token`, stores the new access token, patches the original request header,
and replays it. A `retry` flag prevents an infinite loop. If the refresh itself fails the
client clears the token and returns to the sign-in screen.

**Logout** calls `POST /auth/logout`, which clears the refresh cookie, then clears local
state. Access tokens already issued remain valid until they expire — the documented limit
of stateless JWT.

**Route guarding** is client-side only and checks token expiry from the JWT `exp` claim.
The server middleware remains the actual security boundary.

---

## 🔌 API Reference

Base URL: `http://localhost:3000/api`

### Auth

| Method | Endpoint | Body | Response |
|---|---|---|---|
| POST | `/auth/register` | `{ username, email, password }` | `201` `{ message, user, accessToken }` + refresh cookie |
| POST | `/auth/login` | `{ username, password }` | `200` `{ message, user, accessToken }` + refresh cookie |
| POST | `/auth/refresh-token` | — (cookie only) | `200` `{ message, accessToken }` |
| POST | `/auth/logout` | — | `200` `{ message }`, clears refresh cookie |

### Tasks — all require a Bearer token

| Method | Endpoint | Body / Query | Response |
|---|---|---|---|
| POST | `/tasks/create` | `{ title*, description, status?, deadline*, category?, priority?, tags?, subtasks?, recurrence?, projectId?, goalId?, estimateMinutes?, actualMinutes?, notes? }` | `201` `{ message, task }` |
| GET | `/tasks/fetch` | `?q=&status=&priority=&category=&projectId=&goalId=&from=&to=&sort=&order=&page=&limit=` | `200` `{ message, tasks[], meta: { page, limit, total, pages } }` |
| GET | `/tasks/stats` | `?projectId=&goalId=&from=&to=` | `200` `{ message, stats: { pending, in-progress, completed, total, overdue, completionRate } }` |
| GET | `/tasks/streak` | — | `200` `{ message, streak, longestStreak }` |
| PUT | `/tasks/update/:id` | any subset of the create body | `200` `{ message, task, nextTask? }` |
| DELETE | `/tasks/delete/:id` | — | `200` `{ message, task }` |

`q` searches title, description, notes, subtask titles and tags, case-insensitively.
`sort` accepts `created`, `deadline` or `title`. `limit` is capped at 100. `nextTask` is
returned only when a *recurring* task was just completed, and is the occurrence the
scheduler created.

`PUT /tasks/update/:id` with `{ status: "completed" }` stamps `completedAt`, which is what
the streak counts. Re-saving a completed task does not move that timestamp.

### Goals — all require a Bearer token

| Method | Endpoint | Body / Query | Response |
|---|---|---|---|
| POST | `/goals/create` | `{ title*, description?, targetDate?, status? }` | `201` `{ message, goal }` |
| GET | `/goals/fetch` | `?status=` | `200` `{ message, goals[] }`, each with derived `progress` |
| GET | `/goals/fetch/:id` | — | `200` `{ message, goal }` |
| PUT | `/goals/update/:id` | any subset | `200` `{ message, goal }` |
| DELETE | `/goals/delete/:id` | — | `200` `{ message }`, removes the goal's milestones too |

`progress` is `{ total, completed, percent }`, computed from the goal's milestones
(R-GOAL-1). It is never stored, so it cannot disagree with the milestones it came from.

### Milestones

| Method | Endpoint | Body / Query | Response |
|---|---|---|---|
| POST | `/milestones/create` | `{ goalId*, title*, dueDate?, completedAt? }` | `201` `{ message, milestone }` |
| GET | `/milestones/fetch` | `?goalId*` | `200` `{ message, milestones[] }` |
| PUT | `/milestones/update/:id` | any subset | `200` `{ message, milestone }` |
| PATCH | `/milestones/complete/:id` | `{ completed? }` | `200` `{ message, milestone }` |
| DELETE | `/milestones/delete/:id` | — | `200` `{ message }` |

A milestone carries no `userId` of its own; it is authorised through the goal that owns
it, and cannot be moved to a different goal.

### Projects

| Method | Endpoint | Body / Query | Response |
|---|---|---|---|
| POST | `/projects/create` | `{ title*, description?, color?, goalId? }` | `201` `{ message, project }` |
| GET | `/projects/fetch` | `?goalId=&archived=` | `200` `{ message, projects[] }`, each with `openTaskCount` |
| PUT | `/projects/update/:id` | any subset | `200` `{ message, project }` |
| PATCH | `/projects/archive/:id` | — | `200` `{ message, project }` |
| PATCH | `/projects/restore/:id` | — | `200` `{ message, project }` |
| DELETE | `/projects/delete/:id` | — | `200` `{ message }`, archives rather than deleting |

`color` must be six-digit hex, e.g. `#4f46e5`. `openTaskCount` is derived from the tasks,
never stored. Archived projects are hidden unless `archived=true`.

### Habits

| Method | Endpoint | Body / Query | Response |
|---|---|---|---|
| POST | `/habits/create` | `{ title*, cadence?, targetPerPeriod? }` | `201` `{ message, habit }` |
| GET | `/habits/fetch` | `?archived=` | `200` `{ message, habits[] }`, each with streak and rate |
| GET | `/habits/fetch/:id` | — | `200` `{ message, habit }` |
| GET | `/habits/history/:id` | — | `200` `{ message, dates[] }` as local `YYYY-MM-DD` keys |
| PUT | `/habits/update/:id` | any subset | `200` `{ message, habit }` |
| POST | `/habits/tick/:id` | `{ date?, completed? }` | `200` `{ message, habit }` |
| PATCH | `/habits/archive/:id` | — | `200` `{ message, habit }` |
| PATCH | `/habits/restore/:id` | — | `200` `{ message, habit }` |
| DELETE | `/habits/delete/:id` | — | `200` `{ message }`, removes its completions too |

`cadence` is `daily`, `weekly` or `monthly`, and `targetPerPeriod` is how many times per
that period counts as success (1–31). The streak counts consecutive **scheduled**
occurrences met, not calendar days — so a "3x per week" habit is not broken by a missed
Monday (R-HAB-1, R-HAB-2).

Ticking is idempotent: ticking the same date twice creates one row, not two, enforced by
a unique index on `(habitId, date)`.

---

All endpoints are scoped per user from the verified token — no endpoint accepts a user id
from the client. A resource belonging to another user returns `404`, never `403`, so a
valid id cannot be used to probe for someone else's data.

---

## 🗄️ Data Models

### User — `backend/prisma/schema.prisma`

| Field | Type | Required | Notes |
|---|---|---|---|
| `username` | String | yes | unique, trimmed |
| `email` | String | yes | unique, trimmed, lowercased |
| `password` | String | yes | bcrypt hash, `select: false` — never returned |

### Task — `backend/prisma/schema.prisma`

| Field | Type | Required | Default | Constraints |
|---|---|---|---|---|
| `title` | String | yes | — | ≤ 200 chars |
| `description` | String | no | — | ≤ 5000 chars |
| `status` | String | no | `pending` | `pending` \| `in-progress` \| `completed` |
| `deadline` | Date | yes | — | anchored at local noon — see BUSINESS-LOGIC §3.3 |
| `category` | String | no | `personal` | free text ≤ 40 chars; form offers `personal` \| `learning` \| `office-work` \| `side hustle` plus Custom |
| `priority` | String | no | `medium` | `high` \| `medium` \| `low` |
| `projectId` | UUID → `Project` | no | — | unset by default |
| `goalId` | UUID → `Goal` | no | — | optional direct Goal association |
| `milestoneId` | UUID → `Milestone` | no | — | optional; requires a consistent Goal |
| `recurrence` | JSON | no | — | `{ freq, interval, daysOfWeek }`, absent when not recurring |
| `estimateMinutes` | Number | no | — | whole minutes, `0…1440` |
| `actualMinutes` | Number | no | — | whole minutes, `0…43200` |
| `tags` | String[] | no | — | trimmed, lowercased, de-duplicated |
| `notes` | String | no | — | ≤ 2000 chars |
| `subtasks` | JSON | no | — | embedded task checklist |
| `dateCreated` | Date | no | `Date.now` | true instant, stored UTC |
| `userId` | UUID → `User` | yes | — | from the token |

Every enum and length limit above is declared in `backend/src/constants/index.js` and
validated by `utils/taskValidation.js`. Database fields and relations are declared in the
Prisma schema at `backend/prisma/schema.prisma`.

The `<select>` dropdowns still hardcode their own options; they read from the API's task
metadata instead once 2.2 exposes it.

### Goal — `backend/prisma/schema.prisma`

| Field | Type | Required | Default | Constraints |
|---|---|---|---|---|
| `title` | String | yes | — | ≤ 200 chars |
| `description` | String | no | — | ≤ 5000 chars |
| `targetDate` | Date | no | — | — |
| `status` | String | no | `active` | `active` \| `completed` \| `abandoned` |
| `userId` | UUID → `User` | yes | — | — |

**There is no `progress` field.** Progress is `completedMilestones ÷ totalMilestones`,
computed on read — a stored number would be a second source of truth free to disagree with
the milestones it came from. The Prisma schema has no progress column.

### Milestone — `backend/prisma/schema.prisma`

| Field | Type | Required | Constraints |
|---|---|---|---|
| `goalId` | UUID → `Goal` | yes | — |
| `title` | String | yes | ≤ 200 chars |
| `description` | String | no | ≤ 5000 chars |
| `dueDate` | Date | no | — |
| `completedAt` | Date | no | unset means open |
| `tasks` | Task[] | no | optional task links; progress is derived when present |

No `userId`: a milestone reaches its owner through `goalId`. Tenancy lives in exactly one
place per document.

### Project — `backend/prisma/schema.prisma`

| Field | Type | Required | Constraints |
|---|---|---|---|
| `title` | String | yes | ≤ 200 chars |
| `description` | String | no | ≤ 5000 chars |
| `color` | String | no | six-digit hex, `#rrggbb` — no default |
| `archivedAt` | Date | no | unset means not archived |
| `status` | String | no | — | `active` \| `on-hold` \| `completed` |
| `deadline` | Date | no | — |
| `goalId` | UUID → `Goal` | no | optional relationship |
| `userId` | UUID → `User` | yes | — |

### Habit — `backend/prisma/schema.prisma`

| Field | Type | Required | Default | Constraints |
|---|---|---|---|---|
| `title` | String | yes | — | ≤ 200 chars |
| `cadence` | String | no | `daily` | `daily` \| `weekly` \| `monthly` |
| `targetPerPeriod` | Number | no | `1` | `1…31` — 31 is the most days a monthly period has |
| `archivedAt` | Date | no | — | — |
| `userId` | UUID → `User` | yes | — | — |

### HabitCompletion — `backend/prisma/schema.prisma`

| Field | Type | Required | Constraints |
|---|---|---|---|
| `habitId` | UUID → `Habit` | yes | — |
| `date` | Date | yes | local calendar date, anchored at local noon |
| `userId` | UUID → `User` | yes | denormalised so a streak query needs no join |

**Unique index on `{ habitId, date }`.** One row per habit per day, and the database refuses
a second — otherwise a double-tap stores two rows and the habit's own streak counts both.
Un-ticking a day means deleting a row, which is correct by construction; a stored counter
would need decrement logic that can be wrong.

Goal and project relationships, task-driven milestone progress, and the connected workflow
are documented in [`backend/docs/GOAL-WORKFLOW.md`](./backend/docs/GOAL-WORKFLOW.md).

---

## ✨ Features

### Authentication
`Register.jsx` is one component toggling between sign-up and login, with a password
visibility toggle, submit spinner, and error display. A successful sign-in lands on
`/dashboard`; the access token lives in `localStorage` and the refresh cookie is HTTP-only.

### Task management
Full CRUD, server-side. `TasksPage` queries `/api/tasks/fetch` with search, filters, sort
and pagination, so the response is only what fits on screen. `TaskFormPanel` is one form
for both creating and editing. Deletion requires confirmation.

### Streak
Derived on the server from `Task.completedAt`, scoped per user, exposed at
`/api/tasks/streak` and rendered on the dashboard and in the sidebar badge. Same-day
repeats count once; reopening a task does not decrement history.

### Recurrence
Completing a recurring task materialises the next occurrence at its next future slot,
collapsing missed periods into one non-overdue instance. The follow-on task comes back on
the create response as `nextTask`.

### Goals, milestones, projects and habits
Each has a CRUD API and a list + detail page. A goal's progress is the percentage of its
milestones that are complete — derived on read, never stored. A project is archived rather
than deleted so its tasks keep a parent. Habit streaks are computed over scheduled
occurrences, so a "3× per week" habit survives a missed Monday.

### Planner, calendar and focus
The planner shows Monday–Sunday with tasks bucketed by local day key; the calendar shows
the month with a selected-day drawer. `/focus` is the 25/5 Pomodoro timer, restored from
an absolute end time so a reload mid-session resumes correctly.

### Analytics
Window-scoped aggregates — 7, 30 or 90 days, or all time — for totals, completion rate,
overdue count and a status-mix bar. Nothing is stored; every figure is recomputed from the
tasks themselves.

---

## 🖥️ Routes

| Path | Guard | Component |
|---|---|---|
| `/` | none | `Register` — doubles as login |
| `/dashboard` | `PrivateRoute` | `DashboardPage` |
| `/tasks` | `PrivateRoute` | `TasksPage` |
| `/tasks/:id` | `PrivateRoute` | `TaskDetailPage` |
| `/projects` | `PrivateRoute` | `ProjectsPage` |
| `/projects/:id` | `PrivateRoute` | `ProjectDetailPage` |
| `/goals` | `PrivateRoute` | `GoalsPage` |
| `/goals/:id` | `PrivateRoute` | `GoalDetailPage` |
| `/habits` | `PrivateRoute` | `HabitsPage` |
| `/planner` | `PrivateRoute` | `PlannerPage` |
| `/calendar` | `PrivateRoute` | `CalendarPage` |
| `/focus` | `PrivateRoute` | `FocusPage` |
| `/analytics` | `PrivateRoute` | `AnalyticsPage` |
| `/create-task` | none | redirect → `/tasks` (legacy bookmark) |
| `/timer` | none | redirect → `/focus` (legacy bookmark) |
| `*` | none | NotFound |

---

## ⚠️ Known Issues

Full detail in [`DOMAIN.md` §5](./DOMAIN.md) and
[`ROADMAP.md` Phase 1](./ROADMAP.md).

**Resolved in Phase 1**

- Access and refresh tokens are now distinguishable via a `type` claim
- Logout endpoint clears the refresh cookie
- Password hashes are `select: false` with a `toJSON` transform
- Login no longer enumerates accounts
- Internal errors are no longer leaked to clients
- Deadlines no longer shift a day in negative UTC offsets
- Enum values can no longer be persisted as empty strings

**Resolved in Phase 2**

- Streak and progress statistics are server-side and derived, not client-side counters
- Task list pagination — `page` / `limit` capped at 100, with a `meta` block
- Completion rate is window-scoped rather than a lifetime figure
- Goals, milestones, projects and habits have CRUD APIs and pages of their own

**Open**

- No server-side refresh-token revocation — a stolen access token is valid until it expires
- No refresh token rotation or reuse detection
- Automated tests have been removed by project choice
- No `helmet` on the auth routes (rate limiting is present)
- Deadline storage uses a noon anchor rather than a dedicated date type
- Hardcoded CORS origin — not deployable to another frontend host without editing source
- Frontend checks are lint and a build

---

## 📄 License

ISC
