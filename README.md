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

## Azure Storage hosting

Follow the [manual deployment guide](docs/frontend-deployment-plan.md). Sign in with Azure CLI, fill in [terraform.tfvars.example](terraform/terraform.tfvars.example) as `terraform/terraform.tfvars`, and build with the two public API URLs above. Terraform creates a dedicated resource group and storage account in the selected region, publishes the build and keeps state locally. GitHub Actions only runs checks.

For manual deployment, get `ARM_SUBSCRIPTION_ID` from `az account show --query id -o tsv` after selecting the target subscription. Use `terraform -chdir=terraform output -raw website_url` for the smoke test’s `WEBSITE_URL` after applying the plan.

Use `npm run preview` to inspect a local build. Storage serves the SPA on unknown paths with HTTP 404, unlike Vite preview. Use the root URL for uptime checks. Docker and NGINX remain available for rollback until the Azure cutover is verified.
