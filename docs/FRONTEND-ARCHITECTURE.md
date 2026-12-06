# Forge frontend architecture

Forge's browser client is a React single-page application built with Vite, React Router, Tailwind CSS, and Axios.

Related: [domain guide](DOMAIN.md) · [frontend rules](FRONTEND-BUSINESS-LOGIC.md) · [backend architecture](BACKEND-ARCHITECTURE.md) · [root setup guide](../README.md)

## Data flow

```text
Page → feature component / hook → service module → shared HTTP client → Express API
```

Pages compose feature components. Hooks coordinate resource loading and mutations. Service modules define endpoint calls, while the shared HTTP client handles the API base URL, credentials, and response envelope. Components should not create independent Axios clients.

## Code layout

```text
my-app/src/
├── App.jsx                 # public and authenticated routes
├── AuthProvider.jsx        # session bootstrap and auth context
├── axiosInstance.js        # shared HTTP client and refresh behavior
├── pages/                  # dashboard, tasks, goals, projects, habits, etc.
├── components/             # layout, feature components, and shared UI
├── hooks/                  # auth and resource hooks
├── services/               # HTTP operations grouped by domain
├── constants/              # navigation and feature metadata
├── context/                # shared React context definitions
└── utils/                  # date, JWT, focus storage, and adapters
```

## Routes

Public routes are `/`, `/login`, and `/signup`. The authenticated application includes dashboard, tasks and task details, goals and goal details, projects and project details, habits, Pages and page details, dated Journal entries, Weekly Plan, calendar, focus, settings, and help/docs. The Weekly Plan currently uses `/planner` and `PlannerPage.jsx` internally.

`/analytics` redirects to the dashboard because the standalone analytics page was removed. `/create-task` and `/timer` are legacy redirects. `PrivateRoute` provides the client-side navigation guard; API authorization remains the security boundary.

## Session and API behavior

The access token is held client-side and sent as a bearer token. The refresh token is an httpOnly cookie, and the Axios response interceptor attempts a refresh when an access-token request expires. Failed refresh clears the client session. Protected pages should rely on the auth provider and resource hooks rather than implementing their own token flow.

`VITE_BASE_BACKEND_URL` configures the API origin. Vite embeds this value at build time, so a production URL change requires rebuilding the frontend.

## UI conventions

- Reuse shared UI components and semantic theme tokens from the existing design system.
- Keep loading, empty, error, and populated states distinct.
- Keep filtering behavior in sync with the visible task collection.
- Use shared date utilities for local calendar-day behavior.
- Keep layout responsive and preserve scroll behavior for long pages and dialogs.

The project uses lint and a production build as its frontend CI checks; automated frontend tests are not included.
