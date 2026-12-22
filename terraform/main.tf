data "azurerm_client_config" "current" {}

resource "azurerm_resource_group" "frontend" {
  name     = var.resource_group_name
  location = var.location
}

resource "azurerm_storage_account" "frontend" {
  name                            = var.storage_account_name
  resource_group_name             = azurerm_resource_group.frontend.name
  location                        = azurerm_resource_group.frontend.location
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

locals {
  dist             = "${path.module}/../dist"
  web_container_id = "${azurerm_storage_account_static_website.frontend.storage_account_id}/blobServices/default/containers/$web"
  content_types = {
    js  = "text/javascript"
    css = "text/css"
  }
}

resource "azurerm_role_assignment" "publisher" {
  scope                = local.web_container_id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = data.azurerm_client_config.current.object_id
}

resource "azurerm_storage_blob" "asset" {
  for_each = fileset(local.dist, "assets/**")

  depends_on = [azurerm_role_assignment.publisher]

  name                 = each.value
  storage_container_id = local.web_container_id
  type                 = "Block"
  source               = "${local.dist}/${each.value}"
  content_md5          = filemd5("${local.dist}/${each.value}")
  content_type         = lookup(local.content_types, regex("[^.]+$", each.value), "application/octet-stream")
}

resource "azurerm_storage_blob" "index" {
  name                 = "index.html"
  storage_container_id = local.web_container_id
  type                 = "Block"
  source               = "${local.dist}/index.html"
  content_md5          = filemd5("${local.dist}/index.html")
  content_type         = "text/html; charset=utf-8"
  cache_control        = "no-cache"

  depends_on = [azurerm_storage_blob.asset]

  lifecycle {
    precondition {
      condition     = length(azurerm_storage_blob.asset) > 0
      error_message = "Build the frontend with npm run build before planning a deployment."
    }
  }
}
