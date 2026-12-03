# Forge domain guide

Shared terms and data rules for the Forge frontend and API. For setup and the documentation index, see the [repository README](../README.md) and [documentation index](../README.md#documentation).

## Core concepts

| Concept | Meaning |
|---|---|
| Task | A piece of work with a title, status, priority, category, deadline, and optional links to goals, milestones, or projects. |
| Goal | A longer-term outcome owned by a user and supported by milestones, projects, and tasks. |
| Milestone | A checkpoint within a goal. Its completion can be derived from linked tasks or set manually when it has no tasks. |
| Project | A collection of related tasks, optionally associated with a goal. |
| Habit | A recurring behavior tracked by scheduled completions, separate from one-off tasks. |
| Focus session | A Pomodoro interval managed by the focus workflow. |
| Overdue task | An incomplete task whose deadline is before the user's current calendar day. |

The product uses “Weekly Plan” for the week view. `/planner` remains the current route and `PlannerPage` remains its component name.

## Data principles

### Derive values from source records

Progress and summaries should be computed from the underlying records instead of saved as duplicate counters whenever practical. Examples include goal progress from milestones, task counts from task statuses, and habit streaks from scheduled completion history. This reduces the chance that a counter drifts after an update or deletion.

### Scope user-owned data

Tasks, goals, projects, and habits belong to a user. API reads and writes must be scoped to the authenticated user. A user identifier sent by the browser is not an authorization source.

### Keep date-only values stable

Deadlines are calendar dates from the user's perspective, not arbitrary instants. Parse `YYYY-MM-DD` as a local calendar date and preserve the same calendar day when the value crosses the API/database boundary. Use the shared date helpers rather than duplicating date conversion logic.

## Common values

Task status values currently used by the application are `pending`, `in-progress`, and `completed`. Priorities are `high`, `medium`, and `low`. Categories are user-facing labels and may include custom values; do not assume they form a closed enum.

The Prisma schema is at `backend/prisma/schema.prisma`; request validation and constants are under `backend/src/`. Check those sources before changing this reference because the schema and server validation define the persisted/API contract.

## Security invariants

- Only a verified access token may authorize a protected API request.
- Every owned-record operation must be scoped to the authenticated user.
- Password hashes and token secrets must never be returned in API responses or written to logs.
- Refresh tokens are stored in httpOnly cookies; the browser client refreshes access tokens through the API.
- Empty collections and zero totals must produce safe numeric results, never `NaN` or `Infinity`.
- An incomplete task is overdue only when its deadline is earlier than today; completed tasks must not be labeled overdue.

For the implementation details, see [backend business logic](BACKEND-BUSINESS-LOGIC.md) and [frontend business logic](FRONTEND-BUSINESS-LOGIC.md).


