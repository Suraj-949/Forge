# Forge frontend business rules

Client behavior and presentation rules. Client validation improves feedback but never replaces API validation.

Related: [domain guide](DOMAIN.md) · [frontend architecture](FRONTEND-ARCHITECTURE.md) · [backend rules](BACKEND-BUSINESS-LOGIC.md)

## Authentication

- Treat the auth provider as the source of client session state.
- Send access tokens through the shared HTTP client; allow its refresh flow to handle an expired token once.
- If refresh fails, clear the local session and return the user to a public route.
- Never treat a client route guard as API authorization.
- Do not render private resource data after a failed session refresh.

## Forms and task behavior

- Provide clear required-field and server-error feedback.
- Offer the same task status and priority values accepted by the API.
- Editing a task must preserve values that the user did not change.
- Filtered views must render only matching records; when the filter result is empty, show an empty state rather than unrelated tasks.
- Distinguish no data from loading and error states.
- Ask for confirmation before destructive actions.

## Dates

- Interpret `YYYY-MM-DD` values as local calendar dates.
- Use the shared `utils/dates.js` helpers for formatting, comparisons, reminders, dashboard buckets, calendar, and Weekly Plan.
- Do not use UTC string parsing for date-only values.
- A completed task should not receive an overdue label.

## Presentation

- Use the existing black, white, and green visual system and semantic theme tokens.
- Reuse shared UI components for common controls and dialogs.
- Async actions expose loading and error feedback.
- Keep dialogs within their rounded container and make long dialog content scroll internally.
- Preserve responsive layouts and avoid content overflowing cards or viewport edges.

## Current route behavior

Public pages are the landing page, login, and signup. Authenticated pages cover dashboard, tasks, goals, projects, habits, Weekly Plan, calendar, focus, settings, and help/docs. `/analytics` redirects to the dashboard. The `/planner` URL and `PlannerPage` identifier are retained internally for the Weekly Plan.

The dashboard contains task and productivity summaries. The standalone analytics page is not part of the current application. Planned capabilities are listed separately in [the roadmap](ROADMAP.md) and should not be represented in the UI as already available.
