# Auth0 Terraform — Insurance Optimizer Agent

> **Your AI-powered co-pilot for smarter car insurance decisions.**

## What problem does this solve?

Users need a **secure, personalized insurance comparison experience**. Without authentication:
- We cannot identify who the user is or fetch their policy
- We cannot protect API endpoints from unauthorized access
- We cannot connect user accounts to external services (e.g. Slack notifications)

This Terraform module provisions all Auth0 resources so the app can securely authenticate users and authorize the AI agent to act on their behalf.

---

## Tools & why each one is used

| Tool | Why |
|---|---|
| **Auth0** | Handles login, tokens, and user identity. Eliminates building auth from scratch. |
| **OAuth 2.0 / OIDC** | Industry-standard protocol used by Auth0. The agent gets an access token scoped to the Insurance API so it can read/write only what it's allowed to. |
| **Auth0 Token Vault** | Lets the agent exchange the user's token for a Slack token without the user re-authenticating. Powers the Slack notification flow. |
| **Ghost (Timescale)** | Managed PostgreSQL database. Stores uploaded policies, extracted data, market quotes, and AI recommendations. No infrastructure to manage. |
| **LangGraph** | AI agent orchestration. Runs the insurance comparison logic as a graph of tools — policy lookup, market quote query, recommendation, Slack notification. |
| **Airbyte** _(optional)_ | Syncs real market quote data into Ghost Postgres from insurance data sources. The app works without it using seeded dummy data. |
| **Kiro** | IDE used for development. Provides AI-assisted coding with direct MCP tool access to Ghost (database queries) and Auth0 (tenant management). |

---

## What gets created in Auth0

| Resource | Purpose |
|---|---|
| **Insurance Optimizer API** | Resource server with audience `https://api.insurance-optimizer.io`. Defines what scopes the agent can request (`read:policy`, `write:policy`, `read:recommendations`). |
| **Insurance Optimizer Agent** | Regular web app (Next.js). Issues rotating refresh tokens so users stay logged in. Uses `/auth/callback` (Auth0 SDK v4). |
| **Insurance Optimizer - Frontend** | SPA client for the browser UI. |
| **Token Vault API client** | Special client that enables federated token exchange for Slack. Created via REST API because the Terraform provider does not support this client type. |
| **Backend M2M** | Machine-to-machine client for server-to-server calls. |
| **user / admin roles** | Controls who can read policies vs manage market quotes. |
| **Post-login Actions** | Adds roles and user ID to the JWT. Syncs new users to the backend on first login. |

---

## Setup

### Prerequisites

1. **Terraform ≥ 1.5** — `brew install terraform`
2. Create a **Machine-to-Machine** app in Auth0 Dashboard named `Terraform Management`
3. Grant it the **Auth0 Management API** with scopes: `create:clients`, `update:clients`, `read:clients`, `delete:clients`, `create:resource_servers`, `update:resource_servers`, `create:roles`, `update:roles`, `create:actions`, `update:actions`, `deploy:actions`, `create:client_grants`, `update:branding`
4. Copy `terraform.tfvars.example` → `terraform.tfvars` and fill in your values

### Run

```bash
cd terraform/auth0
terraform init
terraform plan
terraform apply
```

### Copy outputs to `.env`

```bash
terraform output -json                                    # non-sensitive
terraform output -raw insurance_agent_client_secret       # sensitive
terraform output -raw token_vault_custom_api_client_secret
```

| Terraform output | `.env` variable |
|---|---|
| `auth0_domain` | `AUTH0_DOMAIN` |
| `insurance_agent_client_id` | `AUTH0_CLIENT_ID` |
| `insurance_agent_client_secret` | `AUTH0_CLIENT_SECRET` |
| `api_identifier` | `AUTH0_AUDIENCE` |
| `token_vault_custom_api_client_id` | `AUTH0_CUSTOM_API_CLIENT_ID` |
| `token_vault_custom_api_client_secret` | `AUTH0_CUSTOM_API_CLIENT_SECRET` |

---

## Common issues

**"Service not found: https://api.insurance-optimizer.io"** — The Auth0 API resource server doesn't exist yet. Run `terraform apply` or create it manually in the Auth0 Dashboard before logging in.

**Callback mismatch** — Auth0 SDK v4 uses `/auth/callback`, not `/api/auth/callback`. Ensure your Auth0 app's Allowed Callback URLs include `http://localhost:3000/auth/callback`.
