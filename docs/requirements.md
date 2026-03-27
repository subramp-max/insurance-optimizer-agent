# Insurance Optimizer Agent — Requirements Document

## 1. Overview

The Insurance Optimizer Agent is an autonomous AI-powered web application that enables users to upload their current car insurance bill, extracts structured policy data, compares it against live market quotes, and delivers actionable recommendations — all secured via Auth0.

---

## 2. Goals

- Reduce the friction of comparing car insurance options
- Provide transparent, explainable AI-driven recommendations
- Automate data collection from public insurance sources via Apify
- Deliver recommendations via Slack and store knowledge in Notion

---

## 3. System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend (Next.js)                        │
│  - Auth0 login/logout                                            │
│  - PDF/image upload UI                                           │
│  - Recommendation dashboard                                      │
└────────────────────────┬────────────────────────────────────────┘
                         │ REST / GraphQL
┌────────────────────────▼────────────────────────────────────────┐
│                     Backend API (FastAPI)                         │
│  - Auth0 JWT validation middleware                               │
│  - Document ingestion endpoint                                   │
│  - Agent orchestration (LangChain / LangGraph)                   │
│  - Tool modules (see §7)                                         │
└──────┬──────────────────┬──────────────────┬────────────────────┘
       │                  │                  │
┌──────▼──────┐  ┌────────▼──────┐  ┌───────▼────────┐
│  Postgres   │  │  Apify API    │  │  Airbyte       │
│ (Ghost DB)  │  │  (scraping)   │  │  (data sync)   │
└─────────────┘  └───────────────┘  └───────┬────────┘
                                            │
                              ┌─────────────▼──────────┐
                              │  Notion / Slack         │
                              │  (Airbyte connectors)   │
                              └────────────────────────┘
```

---

## 4. Authentication — Auth0

### 4.1 Requirements
- All API endpoints protected by Auth0 JWT Bearer tokens
- Frontend uses Auth0 Universal Login (SPA SDK)
- Roles: `user`, `admin`
- Scopes: `read:policy`, `write:policy`, `read:recommendations`

### 4.2 Auth0 Resources (Terraform-managed)
- Tenant configuration
- Single Page Application (Next.js)
- Machine-to-Machine Application (FastAPI backend)
- API resource server with custom scopes
- Role definitions and role assignments
- Rules/Actions for custom claims

### 4.3 Token Flow
```
User → Auth0 Universal Login → ID Token + Access Token (JWT)
Frontend → API: Authorization: Bearer <access_token>
API → Auth0 JWKS: validate signature + claims
```

---

## 5. Core Features

### 5.1 Document Upload
- Accepted formats: PDF, PNG, JPG, WEBP (max 20MB)
- Upload via signed S3/GCS pre-signed URL or direct multipart POST
- Files stored encrypted at rest; deleted after extraction (configurable retention)

### 5.2 Data Extraction (OCR + LLM)
Extracted fields stored in `user_policies` table:

| Field | Type | Description |
|---|---|---|
| carrier | text | Insurance company name |
| premium | numeric | Monthly/annual premium amount |
| policy_term | text | 6-month / 12-month |
| deductible_comprehensive | numeric | Comprehensive deductible |
| deductible_collision | numeric | Collision deductible |
| liability_bodily_injury | text | e.g. 100/300 |
| liability_property_damage | text | e.g. 100k |
| uninsured_motorist | text | UM/UIM limits |
| vehicle_year | int | Vehicle model year |
| vehicle_make | text | e.g. Toyota |
| vehicle_model | text | e.g. Camry |
| vehicle_vin | text | VIN (masked in UI) |
| extraction_confidence | float | LLM confidence score |

Pipeline:
1. PDF → images via `pdf2image`
2. Images → text via AWS Textract or Google Document AI
3. Raw text → structured JSON via LLM (GPT-4o / Claude 3.5) with function calling
4. Validation layer checks required fields and confidence thresholds
5. Store in Postgres `user_policies` table

### 5.3 Postgres Schema (Ghost Database)

```sql
-- Users (synced from Auth0 via webhook)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth0_sub TEXT UNIQUE NOT NULL,
  email TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Uploaded policy documents
CREATE TABLE policy_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  file_name TEXT,
  file_url TEXT,
  uploaded_at TIMESTAMPTZ DEFAULT now(),
  status TEXT DEFAULT 'pending' -- pending|processing|done|failed
);

-- Extracted policy data
CREATE TABLE user_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES policy_documents(id),
  user_id UUID REFERENCES users(id),
  carrier TEXT,
  premium NUMERIC,
  policy_term TEXT,
  deductible_comprehensive NUMERIC,
  deductible_collision NUMERIC,
  liability_bodily_injury TEXT,
  liability_property_damage TEXT,
  uninsured_motorist TEXT,
  vehicle_year INT,
  vehicle_make TEXT,
  vehicle_model TEXT,
  vehicle_vin TEXT,
  extraction_confidence FLOAT,
  extracted_at TIMESTAMPTZ DEFAULT now()
);

-- Market quotes (populated by Airbyte from Apify)
CREATE TABLE market_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  carrier TEXT,
  premium NUMERIC,
  policy_term TEXT,
  deductible_comprehensive NUMERIC,
  deductible_collision NUMERIC,
  liability_bodily_injury TEXT,
  liability_property_damage TEXT,
  uninsured_motorist TEXT,
  vehicle_year INT,
  vehicle_make TEXT,
  vehicle_model TEXT,
  state TEXT,
  source_url TEXT,
  scraped_at TIMESTAMPTZ,
  synced_at TIMESTAMPTZ DEFAULT now()
);

-- Agent recommendations
CREATE TABLE recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_policy_id UUID REFERENCES user_policies(id),
  cheapest_plan JSONB,
  best_value_plan JSONB,
  coverage_risks JSONB,
  explanation TEXT,
  generated_at TIMESTAMPTZ DEFAULT now(),
  slack_sent BOOLEAN DEFAULT false,
  notion_page_id TEXT
);
```

### 5.4 Apify Integration — Market Quote Scraping

- Actor: custom actor targeting public insurance comparison sites (e.g., The Zebra, NerdWallet)
- Input schema: `{ vehicle_make, vehicle_model, vehicle_year, state, coverage_level }`
- Output: array of quote objects matching `market_quotes` schema
- Schedule: daily refresh via Apify scheduler
- Dataset stored in Apify cloud, synced to Postgres via Airbyte

### 5.5 Airbyte Data Sync

#### Source: Apify Dataset
- Connector: Apify Dataset (HTTP API source)
- Sync mode: Full refresh / Incremental (append)
- Destination: Postgres `market_quotes` table
- Schedule: every 6 hours

#### Airbyte Agent Connectors
| Connector | Direction | Purpose |
|---|---|---|
| Notion | Source | Pull insurance rules, coverage guidelines, state minimums from a Notion database |
| Slack | Destination | Push recommendation summaries to a designated channel |

Notion database schema:
- `rule_name`, `rule_type` (coverage_minimum / best_practice / risk_flag), `description`, `state`, `active`

---

## 6. AI Agent

### 6.1 Framework
- LangChain / LangGraph for agent orchestration
- Model: GPT-4o or Claude 3.5 Sonnet (configurable)
- Memory: per-session conversation memory + persistent policy context

### 6.2 Agent Tools (modular)

| Tool Name | Description |
|---|---|
| `get_user_policy` | Fetches extracted policy data for the authenticated user |
| `query_market_quotes` | Queries `market_quotes` table filtered by vehicle + coverage |
| `get_notion_rules` | Fetches coverage rules/guidelines from Notion via Airbyte |
| `compare_coverage` | Apples-to-apples coverage comparison logic |
| `calculate_value_score` | Scores plans by coverage-per-dollar metric |
| `identify_coverage_gaps` | Flags missing or below-minimum coverage |
| `send_slack_summary` | Sends formatted recommendation to Slack |
| `save_recommendation` | Persists recommendation to Postgres |

### 6.3 Recommendation Output

```json
{
  "cheapest_comparable_plan": {
    "carrier": "Progressive",
    "premium": 89.00,
    "term": "6-month",
    "coverage_match_score": 0.94,
    "savings_vs_current": 23.00
  },
  "best_value_plan": {
    "carrier": "USAA",
    "premium": 102.00,
    "value_score": 8.7,
    "coverage_improvements": ["higher UM limits", "roadside included"]
  },
  "coverage_risks": [
    {
      "risk": "Collision deductible above state average",
      "severity": "medium",
      "recommendation": "Consider lowering to $500"
    }
  ],
  "explanation": "Your current State Farm policy at $112/mo has comparable coverage to Progressive at $89/mo..."
}
```

### 6.4 Explainability
- Every recommendation includes a natural language explanation
- Coverage comparison table shown in UI
- Confidence scores surfaced for extracted data
- Agent reasoning steps logged (LangSmith or equivalent)

---

## 7. Integrations Summary

| Integration | Purpose | Method |
|---|---|---|
| Auth0 | Authentication & authorization | SDK + Terraform |
| Apify | Scrape public insurance quotes | REST API |
| Airbyte | Sync Apify → Postgres, Notion → Agent, Agent → Slack | Airbyte Cloud / OSS |
| Notion | Knowledge base for coverage rules | Airbyte source connector |
| Slack | Deliver recommendation summaries | Airbyte destination connector |
| Postgres | Primary data store | Direct connection |
| OpenAI / Anthropic | LLM for extraction + agent reasoning | API |

---

## 8. Non-Functional Requirements

### 8.1 Security
- All data encrypted in transit (TLS 1.2+) and at rest (AES-256)
- VIN and personal data masked in API responses
- Auth0 JWT validation on every API request
- Uploaded documents deleted after configurable retention period (default: 30 days)
- Secrets managed via environment variables / AWS Secrets Manager / Vault
- OWASP Top 10 mitigations applied

### 8.2 Scalability
- Stateless FastAPI backend — horizontally scalable
- Document processing via async task queue (Celery + Redis or AWS SQS)
- Postgres connection pooling (PgBouncer)
- Airbyte runs independently — no coupling to API latency

### 8.3 Modularity
- Each agent tool is an independent Python module
- Tools registered via LangChain `@tool` decorator
- New tools added without modifying agent core
- Connectors configured via environment variables

### 8.4 Observability
- Structured JSON logging (correlation IDs per request)
- Agent traces via LangSmith
- Metrics: Prometheus + Grafana
- Alerts: PagerDuty / Slack on error rate thresholds

---

## 9. Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14, TypeScript, Tailwind CSS, Auth0 Next.js SDK |
| Backend | FastAPI (Python 3.12), LangChain/LangGraph |
| Database | PostgreSQL 15 (Ghost / Neon / RDS) |
| Queue | Celery + Redis |
| OCR | AWS Textract / Google Document AI |
| LLM | OpenAI GPT-4o / Anthropic Claude 3.5 |
| Scraping | Apify |
| Data Sync | Airbyte Cloud |
| Auth | Auth0 |
| IaC | Terraform |
| Containerization | Docker + Docker Compose |
| CI/CD | GitHub Actions |

---

## 10. Project Structure

```
insurance-optimizer-agent/
├── frontend/                    # Next.js app
│   ├── app/
│   │   ├── (auth)/             # Auth0 login/callback routes
│   │   ├── dashboard/          # Recommendation UI
│   │   └── upload/             # Document upload
│   └── lib/auth0.ts
├── backend/                     # FastAPI app
│   ├── api/
│   │   ├── routes/             # upload, policy, recommendations
│   │   └── middleware/         # Auth0 JWT validation
│   ├── agent/
│   │   ├── tools/              # Modular agent tools
│   │   ├── prompts/            # System prompts
│   │   └── orchestrator.py     # LangGraph agent
│   ├── extraction/             # OCR + LLM extraction pipeline
│   ├── db/                     # SQLAlchemy models + migrations
│   └── integrations/           # Apify, Airbyte, Slack, Notion clients
├── terraform/                   # Auth0 + infra IaC
│   ├── auth0/
│   │   ├── main.tf
│   │   ├── variables.tf
│   │   ├── outputs.tf
│   │   └── terraform.tfvars.example
│   └── infra/                  # Optional: RDS, Redis, ECS
├── airbyte/                     # Airbyte connection configs
│   ├── apify-to-postgres.json
│   ├── notion-source.json
│   └── slack-destination.json
├── docker-compose.yml
└── docs/
    └── requirements.md          # This document
```

---

## 11. API Endpoints

```
POST   /api/v1/upload                  # Upload insurance document
GET    /api/v1/policy/{id}             # Get extracted policy data
POST   /api/v1/recommendations/run     # Trigger agent recommendation
GET    /api/v1/recommendations/{id}    # Get recommendation result
GET    /api/v1/market-quotes           # Browse market quotes (admin)
POST   /api/v1/webhooks/auth0          # Auth0 post-login action webhook
```

---

## 12. Milestones

| Phase | Scope | Duration |
|---|---|---|
| 1 | Auth0 setup, DB schema, upload + extraction pipeline | Week 1-2 |
| 2 | Apify actor, Airbyte sync, market_quotes populated | Week 3 |
| 3 | Agent tools, comparison logic, recommendation engine | Week 4-5 |
| 4 | Notion + Slack Airbyte connectors, frontend dashboard | Week 6 |
| 5 | Security hardening, observability, testing, deployment | Week 7-8 |
