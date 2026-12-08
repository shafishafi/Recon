# Northwind Company & Team Overview

## Who We Are

- **Northwind** is a 40-person B2B SaaS company powering subscription billing, invoicing, and checkout flows for mid-market merchants.
- **Engineering Teams (28 engineers):**
  - **Payments & Billing** (`billing/`, `payments/`): owns Stripe webhooks, invoice generation, and retry queues.
  - **Checkout Experience** (`checkout/`): owns hosted checkout sessions, tax calculation, and cart state.
  - **Platform & Infra** (`infra/`, `k8s/`): owns CI/CD, Kubernetes clusters, observability, and database migrations.
  - **Core App & Growth**: owns merchant dashboard, onboarding, and analytics.

## Key Operational Channels

- **`#ops-releases`:** Required channel for Friday release sign-offs and production deploy announcements.
- **`#incidents`:** Active incident coordination and postmortem links.
- **`#billing-oncall`:** Escalation channel for any anomaly in invoice webhooks, payment retries, or checkout latency.
