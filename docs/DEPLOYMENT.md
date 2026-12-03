# Forge deployment guide

This guide describes the deployment configuration committed in `render.yaml`. It provisions two Render services: a Docker-based Express API and a static Vite frontend. PostgreSQL is required and is configured separately.

## Before deployment

- Push the repository to GitHub or another Git provider connected to Render.
- Create a PostgreSQL database and have its connection URL ready. Use a URL the API service can reach; when the database is hosted on Render, use its internal connection URL where available.
- Confirm `render.yaml` is in the repository root and that the selected branch contains the migrations in `backend/prisma/migrations/`.
- Keep database credentials and secrets out of the repository. Do not put secrets in frontend `VITE_*` variables.

## Deploy with Render Blueprint

1. In Render, create a new Blueprint and connect the Forge repository.
2. Select the branch to deploy and let Render read the root `render.yaml`.
3. Review the API and frontend services before applying the Blueprint. Their current Render service names in the file are `planner-api` and `planner-frontend`.
4. When prompted for `DATABASE_URL`, provide the PostgreSQL connection string. The blueprint generates `JWT_SECRET` and sets production mode, host, and log level.
5. Apply the Blueprint and wait for both services to finish their first deploy.
6. Open the API service's `/api/health` endpoint and then open the frontend service URL. Create an account and verify that authenticated pages can load data.

The Blueprint wires `CORS_ORIGINS` to the frontend's public Render URL and builds `VITE_BASE_BACKEND_URL` from the API's public Render URL. The API container runs `prisma migrate deploy` before starting the server, so committed migrations are applied during deployment.

## Subsequent releases

1. Make and review the code changes locally.
2. Add a Prisma migration for database schema changes and commit it with the code that uses it.
3. Push or merge into the branch connected to Render.
4. Check both Render deploy logs and verify the API health endpoint and the updated UI.

Vite variables are compiled into the frontend bundle at build time. If the API URL changes, rebuild/redeploy the frontend. Back up production data before database changes with significant impact. Prisma migrations are not automatically reversible; plan a forward fix or restore procedure for risky schema changes.

## Manual Docker API deployment

Build the API image from the repository root because the npm workspace lockfile lives there:

```bash
docker build -f backend/Dockerfile -t forge-api .
```

Run it with the required environment values (supply real values securely):

```bash
docker run --rm -p 3000:3000 \
  -e DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public" \
  -e JWT_SECRET="YOUR_RANDOM_SECRET_AT_LEAST_32_CHARACTERS" \
  -e CORS_ORIGINS="https://your-frontend.example.com" \
  forge-api
```

The image applies migrations on startup and listens on the configured `PORT` (3000 by default) at `0.0.0.0`. Provide `NODE_ENV=production` in a production environment.

## Manual frontend build

Configure `VITE_BASE_BACKEND_URL` to the deployed API origin, then build from the repository root:

```bash
npm ci
npm run build --workspace my-app
```

Publish `my-app/dist` on a static host and configure the host to rewrite application routes to `/index.html`, as the Render blueprint does. Because the API URL is baked into the assets, changing it requires another frontend build.

## Troubleshooting

| Symptom | Check |
|---|---|
| API does not become healthy | API logs, `DATABASE_URL`, PostgreSQL connectivity, and the `/api/health` response. |
| Frontend requests fail in the browser | `VITE_BASE_BACKEND_URL`, API CORS allowlist, and the browser's network console. |
| Login or refresh fails across services | HTTPS origins, `CORS_ORIGINS`, cookie settings, and whether the browser sends credentials. |
| Schema error after deploy | Confirm the migration is committed and inspect the API logs for `prisma migrate deploy` output. |
| New frontend API URL has no effect | Rebuild/redeploy the static frontend; Vite variables are build-time values. |

See [backend architecture](BACKEND-ARCHITECTURE.md) for environment variables and database workflow. The CI workflow in `.github/workflows/ci.yml` runs frontend lint/build, a high-severity dependency audit, and a Docker image build.

