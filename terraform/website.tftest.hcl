mock_provider "azurerm" {
  mock_data "azurerm_resource_group" {
    defaults = { location = "westeurope" }
  }
}

variables {
  resource_group_name  = "campus-it-qa-rg"
  storage_account_name = "examplecampusqa"
}

run "manual_deployment" {
  command = plan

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
