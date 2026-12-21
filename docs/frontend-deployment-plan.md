# Campus IT frontend deployment plan

**Status — Draft for review.** Record decisions below before implementation. This document covers the SPA in `campus-frontend`. Deployment and promotion require separate authorization.

## Goal

Build one Linux AMD64 image per release, publish it to GitHub Container Registry (GHCR), test it in QA and promote the same digest to PROD. Each Azure Container App supplies its own public Catalog URL when the container starts. A URL change should require a configuration deployment only.

## Decisions for the owner

Tick an item to accept the proposal or replace it with the agreed alternative. Record public identifiers or references to configuration sources only.

| Accepted | Decision | Proposal | Input still needed |
| --- | --- | --- | --- |
| [x] | Container registry | GitHub Container Registry (`ghcr.io`) | Confirmed by the owner |
| [ ] | Package access | `ghcr.io/<owner>/campus-frontend` | Confirm namespace, package visibility and, for private packages, the pull credential owner and rotation process |
| [ ] | Pipeline platform | GitHub Actions with federated Azure identity | Confirm platform, release branch and production approvers |
| [ ] | Environments | Separate QA and PROD Container Apps and Terraform state | Azure subscription, resource group, region and naming conventions per environment |
| [ ] | Shared resources | Consume the existing Container Apps environment, logging and Terraform state storage | Confirm ownership, resource IDs, remote state keys and how missing prerequisites will be provisioned |
| [ ] | API routing | Supply the public Catalog base URL at startup, including any gateway prefix | Confirm QA and PROD URLs, browser access and allowed SPA origins |
| [ ] | Local development | Keep the current Vite variable for the dev server only | Confirm whether local production previews must also be supported |
| [ ] | Release ownership | Terraform manages the deployed image digest and app settings. CD runs Terraform | Confirm identity permissions, approval gates and rollback owner |

## Starting point

- The React SPA uses Vite, TypeScript, TanStack Query and npm. Preserve the existing flow through `CatalogPage → useDevices → catalog.service → requestJson`.
- `src/features/catalog/services/catalog.service.ts` currently defaults to `import.meta.env.VITE_CATALOG_API_BASE_URL` and appends `/devices`. Preserve the existing GET contract, cancellation signal and response validation.
- The Dockerfile uses Node 24, a build argument for the URL and an unprivileged NGINX runtime. The README still describes an earlier Dockerfile. Reconcile both during implementation.
- NGINX listens on port 8080, exposes `/healthz`, caches hashed assets and falls back to `index.html`. The current `.dockerignore` uses an allowlist.
- The repository has service tests and no Terraform or pipeline definitions yet. Recheck the working tree and `AGENTS.md` before editing. Preserve concurrent changes.

## Configuration contract

| Source | Name | Consumer |
| --- | --- | --- |
| Local development | `VITE_CATALOG_API_BASE_URL` | Vite dev server through the frontend configuration module |
| Terraform input | `catalog_api_base_url` | Container App environment setting |
| Container environment | `CATALOG_API_BASE_URL` | Startup script |
| Public HTTP resource | `GET /config.json` | SPA bootstrap before catalog queries |

Example response using a reserved example domain and an illustrative gateway prefix

```json
{
  "catalogApiBaseUrl": "https://gateway.example.com/catalog"
}
```

The corresponding request is `GET https://gateway.example.com/catalog/devices`. Preserve path prefixes and normalize trailing slashes. Require an absolute HTTPS URL in deployed environments. Reject missing values, credentials, query strings and fragments. Keep the public document limited to the agreed field. Never serialize the whole environment or place tokens, client secrets or registry credentials in browser configuration.

## Implementation sequence

### 1. Load configuration before rendering the catalog

- [ ] Add `src/shared/config/runtime-config.ts` to resolve and validate configuration. Use the dev variable locally and fetch `/config.json` with caching disabled in production builds. Handle invalid JSON, unexpected shapes and HTTP errors.
- [ ] Initialize configuration in `src/main.tsx` before mounting the query consumers. On failure, show an accessible configuration error and issue zero Catalog requests. Avoid a dependency cycle between configuration and HTTP helpers.
- [ ] Move the URL lookup out of the service's Vite default. Keep the endpoint and response contract in the feature service. Keep the shared client independent of React, TanStack Query and feature code.
- [ ] Preserve the current layout, loading state, initial error, empty results and cached cards on refresh failure. Add permanent regression tests for these states and configuration failures.

### 2. Generate public configuration at container startup

- [ ] Remove the URL build argument. Include an executable startup script through the Dockerfile and the `.dockerignore` allowlist. Keep real environment files excluded.
- [ ] Use the unprivileged image's startup mechanism to validate the required variable and generate JSON with a proper JSON encoder. Write atomically to a writable path such as `/tmp/config.json`. Exit with a clear error before serving traffic if generation fails.
- [ ] Add an exact NGINX location for `/config.json` with JSON content type and `Cache-Control: no-store`. Missing configuration must return an error instead of the SPA fallback. Preserve port 8080, health checks and asset caching.
- [ ] Build once without API arguments. Run that image twice with different public test URLs and verify the browser calls the correct endpoint each time. Verify startup fails with missing configuration.

### 3. Define frontend resources in Terraform

- [ ] Add `terraform/{backend,providers,variables,main,outputs}.tf` and environment-specific public inputs under `terraform/environments/`. Use the approved remote backend and isolated state keys. Keep credentials outside version control.
- [ ] Reference the approved shared resources and confirm the Azure deployment identity can provision the app. Configure GHCR pulls according to the approved package visibility.
  - Public package — verify anonymous pull by digest and omit registry credentials.
  - Private package — configure `ghcr.io` with a GitHub username and a Container Apps secret reference for a classic personal access token with `read:packages`. Verify the account has package read access. Use an approved secret store and keep the token out of Terraform inputs, state and browser configuration.
- [ ] Configure the Container App with the immutable image reference, public runtime setting, HTTPS ingress targeting 8080 and probes against `/healthz`. Agree on sizing and scaling before applying. Output the SPA URL for smoke tests.
- [ ] Run formatting, initialization, validation and a plan for each authorized environment. Check plans for unrelated resource changes. Resolve missing shared resources with their owner before deployment.

### 4. Automate build and release

- [ ] On pull requests, run dependency installation, type checking, tests and a container build check. Keep publishing and deployment restricted to trusted release events.
- [ ] On the approved release branch, build once using the Dockerfile and publish to GHCR. For GitHub Actions, grant the publishing job `contents: read` and `packages: write`, verify repository access to the package and authenticate with the job's `GITHUB_TOKEN`.
- [ ] Record the commit SHA and registry digest. Pass the full `ghcr.io/<owner>/campus-frontend@sha256:<digest>` reference to CD. Retain the previous release digest in GHCR for rollback.
- [ ] In QA, run Terraform plan and apply with the QA state, QA inputs and recorded digest. Serialize deployments per environment. Verify the running digest, health endpoint, configuration document and catalog in a browser.
- [ ] For PROD, prepare a separate plan using PROD state and inputs with the QA-tested digest. Require approval before applying that plan. Repeat smoke tests and record the deployed revision and digest.
- [ ] On failure, stop promotion. Roll back through Terraform using the last known good digest and compatible environment settings, then rerun the smoke tests.

### 5. Document and hand over

- [ ] Update `README.md` and `.env.example` with local setup, container commands, the public configuration contract, deployment ownership and rollback. Use placeholders only.
- [ ] Record the verification results, image digest and pending decisions. Separate local checks from evidence gathered in Azure.

## Acceptance checks

| Check | Expected result |
| --- | --- |
| `npm ci`, `npm test`, `npm run build` | All pass without a production API URL in the build. Run lint if a script exists |
| Missing or malformed configuration | Container rejects invalid startup input. SPA reports a configuration error if the document is unavailable or invalid |
| Two runs of the same image | Each serves its own public URL with no stale cache. Both preserve the gateway prefix and append `/devices` once |
| Browser regression suite | Mixed device categories, empty list, initial failure and refresh failure behave as expected |
| Container smoke tests | Health endpoint returns 200, deep links load the SPA, assets remain cacheable and configuration never returns HTML |
| Terraform checks | `terraform fmt -check -recursive`, `terraform validate` and reviewed environment plans pass with isolated state |
| GHCR access | A fresh Container Apps replica in each environment can pull the approved digest after the publishing job has ended |
| Release evidence | QA and PROD run identical digests, each contacts its intended API, and the previous release can be restored |

## Scope limits

Keep Auth0 integration, creation of an API Management gateway, backend changes and shared platform provisioning in separate tasks. Use an existing gateway prefix when available. Resolve unknown API contracts with the owner before changing request paths or response fields.

## Registry references

- [GitHub Container Registry authentication and package access](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
- [Azure Container Apps registry credentials](https://learn.microsoft.com/en-us/python/api/azure-mgmt-appcontainers/azure.mgmt.appcontainers.models.registrycredentials?view=azure-python)
