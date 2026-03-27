# Custom API client for Auth0 Token Vault (federated connection token exchange) — mirrors demo MCP server client pattern
resource "time_sleep" "wait_before_token_vault_client" {
  depends_on = [auth0_client_grant.insurance_agent_api_grant]

  create_duration = "3s"
}

resource "restapi_object" "token_vault_custom_api_client" {
  depends_on = [time_sleep.wait_before_token_vault_client]

  provider = restapi
  path     = "/clients"

  create_method  = "POST"
  read_method    = "GET"
  update_method  = "PATCH"
  destroy_method = "DELETE"

  data = jsonencode({
    name                       = "Insurance Optimizer Token Vault API"
    app_type                   = "resource_server"
    oidc_conformant            = true
    resource_server_identifier = auth0_resource_server.insurance_api.identifier
    jwt_configuration = {
      alg = "RS256"
    }
    grant_types = [
      "urn:auth0:params:oauth:grant-type:token-exchange:federated-connection-access-token",
    ]
  })

  update_data = jsonencode({
    name                       = "Insurance Optimizer Token Vault API"
    app_type                   = "resource_server"
    resource_server_identifier = auth0_resource_server.insurance_api.identifier
  })

  ignore_all_server_changes = true
  id_attribute              = "client_id"
}
