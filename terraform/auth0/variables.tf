variable "auth0_domain" {
  description = "Auth0 tenant domain (e.g. your-tenant.us.auth0.com)"
  type        = string
}

variable "auth0_management_client_id" {
  description = "Client ID of the Auth0 Management API application"
  type        = string
  sensitive   = true
}

variable "auth0_management_client_secret" {
  description = "Client secret of the Auth0 Management API application"
  type        = string
  sensitive   = true
}

variable "api_identifier" {
  description = "Unique URI identifier for the Insurance Optimizer API resource server"
  type        = string
  default     = "https://api.insurance-optimizer.io"
}

variable "frontend_callback_urls" {
  description = "Allowed callback URLs — @auth0/nextjs-auth0 v4 uses /auth/callback"
  type        = list(string)
  default     = [
    "http://localhost:3000/auth/callback",
    "https://insurance-optimizer.io/auth/callback"
  ]
}

variable "frontend_logout_urls" {
  description = "Allowed logout redirect URLs"
  type        = list(string)
  default     = [
    "http://localhost:3000",
    "https://insurance-optimizer.io"
  ]
}

variable "frontend_web_origins" {
  description = "Allowed web origins for CORS"
  type        = list(string)
  default     = [
    "http://localhost:3000",
    "https://insurance-optimizer.io"
  ]
}

variable "token_namespace" {
  description = "Namespace prefix for custom JWT claims (must be a URL)"
  type        = string
  default     = "https://insurance-optimizer.io"
}

variable "backend_webhook_url" {
  description = "Base URL of the FastAPI backend for Auth0 webhook actions"
  type        = string
}

variable "backend_webhook_secret" {
  description = "Shared secret for validating Auth0 webhook calls to the backend"
  type        = string
  sensitive   = true
}

variable "brand_logo_url" {
  description = "URL to the logo shown on Auth0 Universal Login page"
  type        = string
  default     = "https://insurance-optimizer.io/logo.png"
}

# Insurance Optimizer Agent (regular_web) — same role as demo-trade-pro auth0-agent web app
variable "agent_base_url" {
  description = "Base URL for the Next.js Insurance Optimizer app"
  type        = string
  default     = "http://localhost:3000"
}

variable "agent_callback_url" {
  description = "Auth callback for @auth0/nextjs-auth0 v4 (uses /auth/callback, not /api/auth/callback)"
  type        = string
  default     = "http://localhost:3000/auth/callback"
}
