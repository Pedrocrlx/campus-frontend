variable "resource_group_name" {
  description = "Name of the dedicated resource group to create for the frontend."
  type        = string
}

variable "location" {
  description = "Azure region for the frontend resource group and storage account."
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
