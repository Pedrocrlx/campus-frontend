mock_provider "azurerm" {}

variables {
  resource_group_name  = "campus-it-frontend-qa-rg"
  location             = "westeurope"
  storage_account_name = "examplecampusqa"
}

run "manual_deployment" {
  command = plan

  assert {
    condition = (
      azurerm_resource_group.frontend.name == var.resource_group_name &&
      azurerm_resource_group.frontend.location == var.location &&
      azurerm_storage_account.frontend.resource_group_name == azurerm_resource_group.frontend.name &&
      azurerm_storage_account.frontend.location == azurerm_resource_group.frontend.location
    )
    error_message = "The plan must create the frontend group and place storage in the same group and region."
  }

  assert {
    condition = (
      azurerm_storage_blob.index.name == azurerm_storage_account_static_website.frontend.index_document &&
      azurerm_storage_blob.index.content_md5 == filemd5("../dist/index.html") &&
      length(setsubtract(
        toset(["text/javascript", "text/css"]),
        toset([for blob in azurerm_storage_blob.asset : blob.content_type])
      )) == 0
    )
    error_message = "The plan must publish the built index and its JavaScript and CSS assets."
  }
}
