# Next.js Insurance Optimizer Agent — regular web application (same pattern as demo-trade-pro demotradepro_agent)
resource "time_sleep" "wait_before_insurance_agent_client" {
  depends_on = [auth0_resource_server.insurance_api]

  create_duration = "3s"
}

resource "auth0_client" "insurance_optimizer_agent" {
  depends_on = [time_sleep.wait_before_insurance_agent_client]

  name                = "Insurance Optimizer Agent"
  app_type            = "regular_web"
  is_first_party      = true
  callbacks           = [var.agent_callback_url]
  allowed_logout_urls = [var.agent_base_url]
  web_origins         = [var.agent_base_url]
  allowed_origins     = [var.agent_base_url]
  oidc_conformant     = true

  jwt_configuration {
    alg = "RS256"
  }

  grant_types = [
    "authorization_code",
    "refresh_token",
  ]

  refresh_token {
    rotation_type   = "rotating"
    expiration_type = "expiring"
    token_lifetime  = 2592000
    idle_token_lifetime = 1296000
    leeway          = 0
    infinite_idle_token_lifetime = false
    infinite_token_lifetime      = false
  }
}

resource "auth0_client_grant" "insurance_agent_api_grant" {
  client_id = auth0_client.insurance_optimizer_agent.id
  audience  = auth0_resource_server.insurance_api.identifier
  scopes    = ["read:policy", "write:policy", "read:recommendations"]
}
