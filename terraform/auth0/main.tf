terraform {
  required_providers {
    auth0 = {
      source  = "auth0/auth0"
      version = "~> 1.0"
    }
    restapi = {
      source  = "Mastercard/restapi"
      version = "~> 2.0.1"
    }
    time = {
      source  = "hashicorp/time"
      version = "~> 0.9.0"
    }
  }
  required_version = ">= 1.5"
}

provider "auth0" {
  domain        = var.auth0_domain
  client_id     = var.auth0_management_client_id
  client_secret = var.auth0_management_client_secret
}

# Management API compatibility layer (Custom API / resource_server clients — same pattern as demo-trade-pro auth0-agent)
provider "restapi" {
  uri                  = "https://${var.auth0_domain}/api/v2/"
  write_returns_object = true
  rate_limit           = 3

  oauth_client_credentials {
    oauth_client_id      = var.auth0_management_client_id
    oauth_client_secret  = var.auth0_management_client_secret
    oauth_token_endpoint = "https://${var.auth0_domain}/oauth/token"
    endpoint_params = {
      audience = "https://${var.auth0_domain}/api/v2/"
    }
    oauth_scopes = []
  }

  headers = {
    Content-Type = "application/json"
  }
}

# ─────────────────────────────────────────────
# API Resource Server
# ─────────────────────────────────────────────
resource "auth0_resource_server" "insurance_api" {
  name        = "Insurance Optimizer API"
  identifier  = var.api_identifier
  signing_alg = "RS256"

  token_lifetime               = 86400
  skip_consent_for_verifiable_first_party_clients = true

  scopes {
    value       = "read:policy"
    description = "Read user policy data"
  }
  scopes {
    value       = "write:policy"
    description = "Upload and update policy data"
  }
  scopes {
    value       = "read:recommendations"
    description = "Read AI recommendations"
  }
  scopes {
    value       = "admin:quotes"
    description = "Manage market quotes (admin only)"
  }
}

# ─────────────────────────────────────────────
# Single Page Application (Next.js Frontend)
# ─────────────────────────────────────────────
resource "auth0_client" "frontend_spa" {
  name                = "Insurance Optimizer - Frontend"
  description         = "Next.js SPA for Insurance Optimizer Agent"
  app_type            = "spa"
  oidc_conformant     = true
  is_first_party      = true

  callbacks = var.frontend_callback_urls
  allowed_logout_urls = var.frontend_logout_urls
  web_origins         = var.frontend_web_origins

  grant_types = ["authorization_code", "implicit", "refresh_token"]

  jwt_configuration {
    alg = "RS256"
  }

  refresh_token {
    rotation_type   = "rotating"
    expiration_type = "expiring"
    token_lifetime  = 2592000  # 30 days
    idle_token_lifetime = 1296000  # 15 days
    leeway          = 0
    infinite_idle_token_lifetime = false
    infinite_token_lifetime      = false
  }
}

# ─────────────────────────────────────────────
# Machine-to-Machine App (FastAPI Backend)
# ─────────────────────────────────────────────
resource "auth0_client" "backend_m2m" {
  name            = "Insurance Optimizer - Backend API"
  description     = "FastAPI backend M2M client for Auth0 Management API access"
  app_type        = "non_interactive"
  oidc_conformant = true
  is_first_party  = true

  grant_types = ["client_credentials"]

  jwt_configuration {
    alg = "RS256"
  }
}

# Grant backend M2M access to Management API (for user sync webhook)
resource "auth0_client_grant" "backend_management_grant" {
  client_id = auth0_client.backend_m2m.id
  audience  = "https://${var.auth0_domain}/api/v2/"
  scopes    = ["read:users", "update:users", "read:user_idp_tokens"]
}

# Grant backend M2M access to Insurance API
resource "auth0_client_grant" "backend_api_grant" {
  client_id = auth0_client.backend_m2m.id
  audience  = auth0_resource_server.insurance_api.identifier
  scopes    = ["read:policy", "write:policy", "read:recommendations", "admin:quotes"]
}

# ─────────────────────────────────────────────
# Roles
# ─────────────────────────────────────────────
resource "auth0_role" "user_role" {
  name        = "user"
  description = "Standard authenticated user"
}

resource "auth0_role" "admin_role" {
  name        = "admin"
  description = "Administrator with access to market quote management"
}

resource "auth0_role_permissions" "user_permissions" {
  role_id = auth0_role.user_role.id

  permissions {
    resource_server_identifier = auth0_resource_server.insurance_api.identifier
    name                       = "read:policy"
  }
  permissions {
    resource_server_identifier = auth0_resource_server.insurance_api.identifier
    name                       = "write:policy"
  }
  permissions {
    resource_server_identifier = auth0_resource_server.insurance_api.identifier
    name                       = "read:recommendations"
  }
}

resource "auth0_role_permissions" "admin_permissions" {
  role_id = auth0_role.admin_role.id

  permissions {
    resource_server_identifier = auth0_resource_server.insurance_api.identifier
    name                       = "read:policy"
  }
  permissions {
    resource_server_identifier = auth0_resource_server.insurance_api.identifier
    name                       = "write:policy"
  }
  permissions {
    resource_server_identifier = auth0_resource_server.insurance_api.identifier
    name                       = "read:recommendations"
  }
  permissions {
    resource_server_identifier = auth0_resource_server.insurance_api.identifier
    name                       = "admin:quotes"
  }
}

# ─────────────────────────────────────────────
# Auth0 Action — Add roles + user_id to token
# ─────────────────────────────────────────────
resource "auth0_action" "add_claims_to_token" {
  name    = "Add Custom Claims to Token"
  runtime = "node18"
  deploy  = true

  code = <<-EOT
    exports.onExecutePostLogin = async (event, api) => {
      const namespace = '${var.token_namespace}';

      // Add roles to access token and ID token
      const roles = event.authorization?.roles ?? [];
      api.accessToken.setCustomClaim(`$${namespace}/roles`, roles);
      api.idToken.setCustomClaim(`$${namespace}/roles`, roles);

      // Add internal user_id claim
      api.accessToken.setCustomClaim(`$${namespace}/user_id`, event.user.user_id);
      api.idToken.setCustomClaim(`$${namespace}/user_id`, event.user.user_id);
    };
  EOT

  supported_triggers {
    id      = "post-login"
    version = "v3"
  }
}

# ─────────────────────────────────────────────
# Auth0 Action — Sync user to backend on first login
# ─────────────────────────────────────────────
resource "auth0_action" "sync_user_to_backend" {
  name    = "Sync User to Insurance Backend"
  runtime = "node18"
  deploy  = true

  code = <<-EOT
    const axios = require('axios');

    exports.onExecutePostLogin = async (event, api) => {
      if (event.stats.logins_count !== 1) return; // only on first login

      try {
        await axios.post('${var.backend_webhook_url}/api/v1/webhooks/auth0', {
          sub:   event.user.user_id,
          email: event.user.email,
        }, {
          headers: { 'x-webhook-secret': event.secrets.WEBHOOK_SECRET }
        });
      } catch (err) {
        // non-blocking — log but don't fail login
        console.error('User sync failed:', err.message);
      }
    };
  EOT

  supported_triggers {
    id      = "post-login"
    version = "v3"
  }

  dependencies {
    name    = "axios"
    version = "1.6.0"
  }

  secrets {
    name  = "WEBHOOK_SECRET"
    value = var.backend_webhook_secret
  }
}

resource "auth0_trigger_actions" "post_login_sync" {
  trigger = "post-login"

  actions {
    id           = auth0_action.add_claims_to_token.id
    display_name = auth0_action.add_claims_to_token.name
  }

  actions {
    id           = auth0_action.sync_user_to_backend.id
    display_name = auth0_action.sync_user_to_backend.name
  }
}

# ─────────────────────────────────────────────
# Branding (optional)
# ─────────────────────────────────────────────
resource "auth0_branding" "insurance_branding" {
  logo_url = var.brand_logo_url

  colors {
    primary         = "#1D4ED8"
    page_background = "#F9FAFB"
  }
}
