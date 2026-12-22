# Azure Storage deployment plan

[Migration ticket](https://trello.com/c/yo7o3TTP) · [MVP](https://app.notion.com/p/424f0fdef6b980058f24caa016df90ea)

## Target release flow

| Trigger | Action | Result |
| --- | --- | --- |
| Developer runs `npm run deploy:qa` on a feature branch | Build and publish the working tree using the developer's Azure CLI session | QA updates on demand |
| Developer verifies QA and opens a pull request | GitHub Actions runs tests, builds the app and checks Terraform with a mock provider | Validation only |
| Push to `main`, including a merged pull request | Run verification again, then run `npm run deploy:prod` for the same commit | Automatic production release and smoke check |

Test the changes in QA before opening the PR. If a check fails, fix the branch and repeat the QA deployment. QA sign-off is a manual step. Protect `main` with required PR checks to prevent direct pushes from bypassing review.

**Implementation status.** The [workflow](../.github/workflows/frontend.yml) currently runs verification only. Both deployment commands and the production job are planned. Use the [manual QA procedure](#current-manual-qa-deployment) until the commands are available.

## Implementation plan

1. **Separate the environments.** Reuse the Terraform module with distinct resource groups, storage accounts, API URLs and state for QA and production. Preserve the existing QA resources and local state. Provision a private Azure Blob backend outside the frontend resource group for production. If production resources already exist, reconcile their state before the first apply. Never migrate QA state into production.
2. **Configure production access.** Create the GitHub `production` environment, restrict deployments to `main` and federate its OIDC identity with Azure. Give only the deployment job `id-token: write` and `contents: read`. Configure Terraform and its backend for OIDC and Entra ID. Grant the identity access to production state, infrastructure and website blobs. Account for the module's resource group creation and role assignment permissions during setup. The publisher role follows the calling identity, so keep the QA and production identities separate.
3. **Configure each build.** Supply the production subscription, tenant and client IDs, backend settings, Terraform inputs (resource group, location and storage account name) and both public API URLs through the production environment. Use the QA settings locally. Reject missing inputs before building. Configure CORS separately for each site's origin.
4. **Share the deployment steps.** Both npm commands should select the target explicitly, build with its API URLs, initialize the matching backend, validate, save a plan and apply that exact plan without rebuilding. Isolate backend metadata and plan files per environment. Keep local QA inputs out of the production runner. Review the first production plan before enabling automatic releases.
5. **Extend GitHub Actions.** Run the production job only on pushes to `main` after verification succeeds. Check out the verified commit, set up Node 24 and Terraform, run `npm ci` and invoke `npm run deploy:prod`. Serialize production deployments and let an active apply finish. Fail the job if the published root or assets fail verification. A failed smoke check can occur after publication and requires investigation.

For production rollback, revert the change through a PR and let the next push to `main` redeploy the corrected revision.

## Current manual QA deployment

Run commands from the repository root with Node 24, Terraform 1.7+ and Azure CLI. Use the existing QA checkout and state for repeat deployments.

### Prepare Azure and local state

Terraform creates a dedicated resource group and storage account in the same region. Ensure Microsoft.Storage is registered in the subscription. Your Azure CLI identity needs permission to create resource groups, manage the storage account and assign roles (`Microsoft.Authorization/roleAssignments/write`). Shared keys are disabled.

Terraform grants the current Azure identity **Storage Blob Data Contributor** on the site's `$web` container before uploading assets. Use the same identity for subsequent deployments. Switching identities can replace the managed assignment.

```sh
az login
az account set --subscription '<subscription-id>'
export ARM_SUBSCRIPTION_ID="$(az account show --query id -o tsv)"
cp -n terraform/terraform.tfvars.example terraform/terraform.tfvars
```

Choose the subscription ID in Azure Portal → Subscriptions. Edit `terraform/terraform.tfvars` with a new frontend group name, an Azure region and a globally unique storage account name. Choose a region from `az account list-locations --query "[].name" -o table`. Avoid shared groups because Terraform manages the entire group lifecycle. No GitHub identity is required.

Terraform stores state in `terraform/terraform.tfstate`. Keep it private, back it up and reuse it for subsequent deployments. Use this checkout for one environment. If resources already have remote state, stop and reconcile that state before switching backends. Migrate local state to a shared backend before automating deployments.

### Build and publish

Replace both example URLs with the public HTTPS bases from the backend outputs or gateway. Include any gateway prefix and omit endpoint paths. Vite embeds both values in the public build.

```sh
export VITE_CATALOG_API_BASE_URL=https://catalog.example
export VITE_LOAN_API_BASE_URL=https://loan.example
npm ci
npm test
npm run build
terraform -chdir=terraform init
terraform -chdir=terraform validate
terraform -chdir=terraform test
terraform -chdir=terraform plan -out=site.tfplan
```

Review the plan for the new resource group, dedicated storage account, static website, container role assignment, assets and index. Keep the build unchanged between plan and apply. Rebuild and replan whenever code or API URLs change.

```sh
terraform -chdir=terraform apply site.tfplan
terraform -chdir=terraform output -raw website_url
```

### Recover from HTTP 403 while checking existing blobs

The Azure Owner role covers resource management. Terraform also needs [blob data access through Microsoft Entra ID](https://learn.microsoft.com/en-us/azure/storage/blobs/authorize-access-azure-active-directory). Keep the local state after a partial deployment. If the role assignment is missing, create and review a fresh plan and apply it. Azure may take [up to ten minutes](https://learn.microsoft.com/en-us/azure/storage/blobs/assign-azure-role-data-access) to enforce the new permission after Terraform creates it.

Check access with the same Azure CLI identity, replacing the account name with your Terraform input.

```sh
az storage blob exists --auth-mode login --account-name '<storage-account-name>' \
  --container-name '$web' --name index.html --query exists
```

Either boolean means the existence check succeeded. A missing file returns `false` before publication. Review a fresh `terraform -chdir=terraform plan -out=site.tfplan` and run `terraform -chdir=terraform apply site.tfplan` to resume.

## API access

Use the HTTPS origin from `website_url` without its trailing slash. Configure the component answering browser requests, including any API gateway. For direct Azure APIs, the following commands show initial setup with the Azure resource names from the corresponding backend deployments. Inspect existing policies first. If Loan already has a policy, update it with the complete approved origin and method lists to preserve existing clients.

```sh
site=$(terraform -chdir=terraform output -raw website_url)
origin=${site%/}
az functionapp cors add --resource-group '<catalog-group>' --name '<catalog-app>' --allowed-origins "$origin"
az containerapp ingress cors enable --resource-group '<loan-group>' --name '<loan-app>' \
  --allowed-origins "$origin" --allowed-methods GET OPTIONS
```

Keep these rules in sync with backend infrastructure. Require an explicit matching origin for both APIs. The current SPA has no Auth0 client. When enabling [Auth0](https://trello.com/c/q7VdVW1M), register each environment origin under Allowed Web Origins, its exact SDK redirect URI under Allowed Callback URLs and its exact post-logout URI under Allowed Logout URLs. Test login and logout before retiring previous URLs.

## Verify and roll back QA

Check the published root against the build just applied. Run this in Bash so a failed HTTP request fails the pipeline.

```sh
set -o pipefail
site=$(terraform -chdir=terraform output -raw website_url)
curl -fsS "${site%/}/" | cmp dist/index.html -
```

Open the root, then /catalog/deep-link directly and reload. Storage returns index.html with HTTP 404 for unknown paths. Verify that scripts and styles return 200 and that devices and counts match the API responses. Use the root for probes.

Record the commit, site URL and browser results. Terraform can remove stale assets when publishing a new build. To roll back, rebuild the previous revision with its public URLs, review a fresh plan using the same state and apply it.

## Evidence for ticket 53

Local Chromium checks rendered a device and availability count on the root (200), direct nested navigation (404) and reload (404) with simulated responses. On 2026-12-22, the QA Storage endpoint served the deployed index, JavaScript and CSS with HTTP 200. The nested path returned the same index with HTTP 404. All responses matched the local build byte for byte. Live browser and API CORS checks remain pending.
