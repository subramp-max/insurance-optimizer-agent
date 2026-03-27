output "frontend_client_id" {
  description = "Auth0 Client ID for the Next.js SPA — set as NEXT_PUBLIC_AUTH0_CLIENT_ID"
  value       = auth0_client.frontend_spa.client_id
}

output "backend_client_id" {
  description = "Auth0 Client ID for the FastAPI M2M app — set as AUTH0_CLIENT_ID"
  value       = auth0_client.backend_m2m.client_id
}

output "backend_client_secret" {
  description = "Auth0 Client Secret for the FastAPI M2M app — set as AUTH0_CLIENT_SECRET"
  value       = auth0_client.backend_m2m.client_secret
  sensitive   = true
}

output "api_identifier" {
  description = "API audience identifier — set as AUTH0_AUDIENCE"
  value       = auth0_resource_server.insurance_api.identifier
}

output "auth0_domain" {
  description = "Auth0 domain — set as AUTH0_DOMAIN / NEXT_PUBLIC_AUTH0_ISSUER_BASE_URL"
  value       = var.auth0_domain
}

output "user_role_id" {
  description = "Auth0 Role ID for the 'user' role"
  value       = auth0_role.user_role.id
}

output "admin_role_id" {
  description = "Auth0 Role ID for the 'admin' role"
  value       = auth0_role.admin_role.id
}

output "insurance_agent_client_id" {
  description = "Auth0 Client ID for the Insurance Optimizer Agent app — set AUTH0_CLIENT_ID"
  value       = auth0_client.insurance_optimizer_agent.client_id
}

data "auth0_client" "insurance_optimizer_agent_data" {
  client_id = auth0_client.insurance_optimizer_agent.client_id
}

output "insurance_agent_client_secret" {
  description = "Auth0 Client Secret for the Insurance Optimizer Agent app — set AUTH0_CLIENT_SECRET"
  value       = data.auth0_client.insurance_optimizer_agent_data.client_secret
  sensitive   = true
}

output "token_vault_custom_api_client_id" {
  description = "Custom API client for Token Vault — set AUTH0_CUSTOM_API_CLIENT_ID"
  value       = restapi_object.token_vault_custom_api_client.id
}

data "auth0_client" "token_vault_custom_api_data" {
  client_id = restapi_object.token_vault_custom_api_client.id
}

output "token_vault_custom_api_client_secret" {
  description = "Custom API client secret — set AUTH0_CUSTOM_API_CLIENT_SECRET"
  value       = data.auth0_client.token_vault_custom_api_data.client_secret
  sensitive   = true
}
