variable "resource_group_name" {
  description = "Existing resource group for this environment."
  type        = string
}

variable "storage_account_name" {
  description = "Globally unique storage account name dedicated to the frontend."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9]{3,24}$", var.storage_account_name))
    error_message = "Use 3 to 24 lowercase letters and digits."
  }
}

variable "deployment_principal_id" {
  description = "Object ID of the service principal used by GitHub Actions for this environment."
  type        = string
}
