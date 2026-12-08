# Northwind Architecture & Data Boundaries

## Critical Paths

- **Tier-0 Services:** `billing-api`, `checkout-service`, and `webhook-worker`. Any change here falls under Q4 Priority #1 (99.95% uptime SLA).
- **Database Safety:**
  - Direct writes or ad-hoc SQL mutations against production databases are **prohibited** outside audited migration scripts.
  - Destructive schema changes (`DROP TABLE`, `DROP COLUMN`, non-concurrent index locks) require Platform + Billing owner approval and a maintenance window.

## Observability Minimums

- Production deploys must include or verify at least one **detection signal** (error-rate alert, webhook lag monitor, or checkout conversion metric) watched for 15 minutes post-deploy.
