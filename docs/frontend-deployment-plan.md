# Azure Storage release runbook

[Migration ticket](https://trello.com/c/yo7o3TTP) · [MVP](https://app.notion.com/p/424f0fdef6b980058f24caa016df90ea)

The frontend is a static Vite build. Catalog remains on Functions and Loan on Container Apps. Production promotion uses the same Git commit as QA, with a separate build because Vite embeds public URLs.

## Provision once per environment

Use Terraform 1.6+ and Azure CLI with an authorized provisioning identity. Use a separate working directory or TF_DATA_DIR for each environment. Select the intended subscription, register Microsoft.Storage and prepare an existing resource group and a private Azure state container. Grant the provisioner access to state, resource management and role assignment rights on the target group, and blob data access for website setup. Keep these privileges separate from publishing.

Create a distinct Microsoft Entra application and service principal per environment. Configure GitHub OIDC federation with issuer `https://token.actions.githubusercontent.com`, audience `api://AzureADTokenExchange` and subject `repo:Pedrocrlx/campus-frontend:environment:QA` or `repo:Pedrocrlx/campus-frontend:environment:PROD`. Use the enterprise application's **object ID** for Terraform. The publisher receives Storage Blob Data Contributor on the site's `$web` container only. Allow time for role propagation.

From the repository root, replace the examples with the subscription ID from Azure, existing state storage names, target group, globally unique site account and publisher object ID. Use a different state key and site account for PROD.

```sh
export ARM_SUBSCRIPTION_ID='<subscription-id>'
az account set --subscription "$ARM_SUBSCRIPTION_ID"
export TF_DATA_DIR="$PWD/terraform/.terraform/qa"
terraform -chdir=terraform init \
  -backend-config=resource_group_name=state-rg \
  -backend-config=storage_account_name=examplestate \
  -backend-config=container_name=tfstate \
  -backend-config=key=frontend/qa.tfstate
terraform -chdir=terraform plan -out=qa.tfplan \
  -var=resource_group_name=campus-it-qa-rg \
  -var=storage_account_name=examplecampusqa \
  -var=deployment_principal_id='<publisher-object-id>'
```

Review the plan for the dedicated account, website and role assignment only. After approval, run `terraform -chdir=terraform apply qa.tfplan` and `terraform -chdir=terraform output`. The website is publicly readable. Keep private files out of dist/.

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

## GitHub Actions

Before merging, create QA and PROD environments restricted to main. Require independent reviewers for PROD and prevent self-review. Without those GitHub protection rules the workflow can deploy automatically to both environments.

Set these **environment variables** in GitHub Settings → Environments for each target.

| Variable | Source |
| --- | --- |
| AZURE_CLIENT_ID | Application (client) ID for the federated publisher |
| AZURE_TENANT_ID, AZURE_SUBSCRIPTION_ID | Directory and subscription IDs in Azure |
| STORAGE_ACCOUNT_NAME, WEBSITE_URL | Terraform outputs storage_account_name and website_url |
| VITE_CATALOG_API_BASE_URL, VITE_LOAN_API_BASE_URL | Public HTTPS API bases from the backend outputs or gateway, including any prefix and excluding endpoint paths, credentials, query and fragment |

PR checks run npm tests, production build and Terraform validation. Pushes to main publish QA after checks. Approve PROD only after QA smoke tests and a browser check. Resolve pending approvals promptly because the workflow serializes main releases.

## Verification and rollback

- The smoke step compares the deployed root and hashed assets with dist/, repeats a nested navigation, and requests both APIs with the site origin using the application's response parsers. Repeat locally with the matching build and public variables using `node scripts/smoke.mjs` on Node 24.
- Open the root, then /catalog/deep-link directly and reload. Storage returns index.html with HTTP 404 for missing paths. Verify that scripts and styles return 200 and that devices and counts match the API responses. There is no native rewrite to 200. Use the root for probes.
- Record the run URL, SHA, site URL, approval, browser results and API statuses per environment. On failure stop promotion. Revert the change through a reviewed PR and restore previous environment settings when applicable. Retain prior hashed assets for existing tabs.
- After successful Azure validation and cutover, remove Dockerfile, NGINX configuration and .dockerignore here. Retire only the frontend Container App in campus-infrastructure via a separately reviewed plan. Preserve shared resources and the Loan app.

## Evidence for ticket 53

Local checks passed for npm ci, tests, production build, actionlint, Terraform formatting, initialization without a backend and validation. Chromium rendered a simulated device and availability count on the root (200), direct nested navigation (404) and reload (404) with mocked APIs. No live Azure plan, publish, CORS or browser evidence yet. Provisioning, environment configuration and deployment approval remain outstanding.
