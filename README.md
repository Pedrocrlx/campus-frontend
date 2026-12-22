# Campus IT frontend

React, Vite and TypeScript frontend for the Campus IT Loan System. The catalog loads devices over HTTP and renders them with shadcn/ui cards styled with Tailwind CSS.

## Frontend architecture

The SPA groups code by feature. The catalog request flows through
`CatalogPage → useDevices → catalog.service → requestJson → GET /devices`.

- `src/app/` composes the page and provides a single TanStack Query client.
- `src/pages/` renders loading, error, empty and success states. The catalog's `DeviceCard` formats available specifications.
- `src/features/catalog/hooks/` owns the query key, caching and cancellation. The catalog is read-only. Future writes belong in mutation hooks that invalidate affected query keys after success.
- `src/features/catalog/services/` defines the endpoint and validates the JSON fields used by the UI against the contract in `types/`. Services are independent of React. The backend owns permissions, availability and loan rules.
- `src/shared/` contains reusable UI and the Fetch client. The client handles headers, HTTP errors and JSON parsing. It accepts request options for headers such as future authorization tokens. Shared code has no feature dependencies.

## Local development

Use Node.js 22.12 or later.

Copy `.env.example` to `.env.local` and set `VITE_CATALOG_API_BASE_URL` to the public Catalog service URL from deployment outputs or the API Management gateway prefix. Omit the final `/devices` path. Vite embeds this value at build time. Keep credentials and tokens out of Vite variables. Restart the dev server after configuration changes.

Set `VITE_LOAN_API_BASE_URL` to the public Loan Service URL from Azure Container Apps or its API Management prefix. Omit the endpoint path. The catalog independently requests `GET /device-model/availability` and matches `device_model_id` to each catalog `id`. The per-unit endpoint `GET /device-unit/availability` is unnecessary for model totals. Missing configuration or a failed initial request leaves the catalog visible with unknown availability. A failed refresh keeps previous counts with a warning.

```sh
npm ci
npm run dev
```

Run `npm run build` to type-check and build the app. Run `npm test` to verify the catalog service and HTTP client with simulated responses.

## Production container

The multi-stage Docker build uses Node.js 24 to compile the frontend and serves the static output with unprivileged NGINX on port 8080.

Supply both public API base URLs when building the image. Replace the example hosts with the deployed URLs. Changing NGINX environment variables requires rebuilding the bundle to affect the frontend.

```sh
docker build --platform linux/amd64 --build-arg VITE_CATALOG_API_BASE_URL=https://catalog.example --build-arg VITE_LOAN_API_BASE_URL=https://loan.example -t campus-frontend:local .
docker run --rm -p 127.0.0.1:8080:8080 campus-frontend:local
```

Open http://localhost:8080 or check the probe with `curl -fsS http://localhost:8080/healthz`.

### Azure Container Apps

- Publish the Linux AMD64 image to a registry that the Container App can pull from. Promote the same image digest from QA to PROD after approval.
- Enable external HTTP ingress with target port `8080` and set `allowInsecure` to `false`. Azure terminates HTTPS at ingress.
- Configure HTTP startup, readiness, and liveness probes on port `8080` at `/healthz`.
- The frontend requires zero runtime environment variables.
