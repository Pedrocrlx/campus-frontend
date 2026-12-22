data "azurerm_resource_group" "frontend" {
  name = var.resource_group_name
}

resource "azurerm_storage_account" "frontend" {
  name                            = var.storage_account_name
  resource_group_name             = data.azurerm_resource_group.frontend.name
  location                        = data.azurerm_resource_group.frontend.location
  account_kind                    = "StorageV2"
  account_tier                    = "Standard"
  account_replication_type        = "LRS"
  https_traffic_only_enabled      = true
  min_tls_version                 = "TLS1_2"
  shared_access_key_enabled       = false
  allow_nested_items_to_be_public = false
}

resource "azurerm_storage_account_static_website" "frontend" {
  storage_account_id = azurerm_storage_account.frontend.id
  index_document     = "index.html"
  # Storage serves the SPA shell with status 404 for unknown paths.
  error_404_document = "index.html"
}

resource "azurerm_role_assignment" "publisher" {
  # Enabling the static website creates the $web container.
  scope                = "${azurerm_storage_account_static_website.frontend.storage_account_id}/blobServices/default/containers/$web"
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = var.deployment_principal_id
  principal_type       = "ServicePrincipal"
}
