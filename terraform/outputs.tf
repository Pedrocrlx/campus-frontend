output "website_url" {
  description = "Public HTTPS URL of the static website."
  value       = azurerm_storage_account.frontend.primary_web_endpoint
  depends_on  = [azurerm_storage_account_static_website.frontend]
}

output "storage_account_name" {
  description = "Storage account used for publishing the Vite build."
  value       = azurerm_storage_account.frontend.name
}
