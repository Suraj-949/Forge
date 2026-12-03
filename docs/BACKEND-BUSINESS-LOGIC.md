# Forge backend business rules

Rules enforced at the API boundary. The API is authoritative even when the browser performs the same validation for immediate feedback.

Related: [domain guide](DOMAIN.md) · [backend architecture](BACKEND-ARCHITECTURE.md) · [frontend rules](FRONTEND-BUSINESS-LOGIC.md)

## Authentication and ownership

- Protected requests require a valid access token. A refresh token is only for issuing a new access token.
- The authenticated user ID comes from the verified token, never from request data.
- Every operation on a user-owned record must scope the query by that user ID. Return not-found for records the user does not own.
- Passwords are stored as hashes and must never be selected into or serialized in an API response.
- Login must not reveal whether the email/username or password was the incorrect credential.
- Refresh tokens use httpOnly cookies. Cookie-bearing requests are checked against the configured origin policy.

## Tasks

- Require a non-empty trimmed title.
- Validate status and priority against the values accepted by the application; defaults are `pending` and `medium`.
- Treat category as a user-facing label, allowing supported custom labels within the server's length limit.
- Take `userId` from authentication and validate every referenced goal, project, or milestone against the same user and the relationship rules.
- On update, omitted fields remain unchanged. Explicit `null` may clear nullable fields only where supported.
- Validate and normalize subtasks, tags, recurrence, and numeric estimates before writing through Prisma.
- Preserve the calendar day submitted for a deadline. Do not parse a date-only string as UTC midnight.
- Scope task search, filtering, sorting, and pagination to the authenticated user's tasks.

The exact accepted fields and limits are implemented in `backend/src/utils/taskValidation.js`, `entityValidation.js`, and `backend/src/constants/`. Keep this document aligned with those sources when changing API behavior.

## Goals, milestones, projects, and habits

- Goals, projects, and habits are user-owned records.
- A milestone belongs to a goal, and its owner is established through that goal.
- Goal progress is derived from milestone state rather than stored as a second counter.
- Projects and milestones may be linked to tasks only when the selected records satisfy ownership and relationship constraints.
- Habit completions belong to both a habit and its owner; duplicate completion for the same habit and date is prevented by the database uniqueness constraint.
- Archiving a project or habit changes its archived state; it does not transfer ownership.

## Dates and derived values

Use the shared backend date utilities for local-day comparisons. A task is overdue when it is incomplete and its deadline precedes the current local calendar day. Completed tasks must not count as overdue. Empty result sets must produce safe zero values in summary calculations.

Progress, counts, and streak summaries should be derived from their source rows whenever practical. Avoid storing duplicate aggregates that can become inconsistent after edits or deletes.

## Errors and logging

Return consistent response envelopes and suitable HTTP status codes. Do not include stack traces, raw Prisma errors, password data, cookies, or tokens in client responses/log output. Request IDs should be retained when logging failures so server-side investigation can correlate a request safely.

There is no automated test suite in this repository. CI checks lint, build, dependency audit, and backend image construction.
