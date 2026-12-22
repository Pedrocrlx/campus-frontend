# Manual deployment to Azure Storage

[Migration ticket](https://trello.com/c/yo7o3TTP) · [MVP](https://app.notion.com/p/424f0fdef6b980058f24caa016df90ea)

Run commands from the repository root with Node 24, Terraform 1.7+ and Azure CLI. GitHub Actions only checks the build and Terraform with a mock provider. Automated deployment is deferred.

## Prepare Azure and local state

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

## Build and publish

Replace both example URLs with the public HTTPS bases from the backend outputs or gateway. Include any gateway prefix and omit endpoint paths. Vite embeds both values in the public build.

```sh
export VITE_CATALOG_API_BASE_URL=https://catalog.example
export VITE_LOAN_API_BASE_URL=https://loan.example
npm ci
node scripts/check-config.mjs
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

## Verify and roll back

With the same exported public API URLs and build, run the smoke test against the Terraform website output.

```sh
WEBSITE_URL="$(terraform -chdir=terraform output -raw website_url)" node scripts/smoke.mjs
```

Open the root, then /catalog/deep-link directly and reload. Storage returns index.html with HTTP 404 for unknown paths. Verify that scripts and styles return 200 and that devices and counts match the API responses. Use the root for probes.

Record the commit, site URL and browser results. Terraform can remove stale assets when publishing a new build. To roll back, rebuild the previous revision with its public URLs, review a fresh plan using the same state and apply it.

## Evidence for ticket 53

Local Chromium checks rendered a device and availability count on the root (200), direct nested navigation (404) and reload (404) with simulated responses. On 2026-12-22, the QA Storage endpoint served the deployed index, JavaScript and CSS with HTTP 200. The nested path returned the same index with HTTP 404. All responses matched the local build byte for byte. Live browser and API CORS checks remain pending.
