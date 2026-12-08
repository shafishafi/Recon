# Northwind On-Call & Rollback Runbook

## Rotation & Escalation

- **Primary On-Call:** Monitors `#ops-releases`, Datadog checkout/billing alerts, and PagerDuty.
- **Secondary On-Call:** Backup for P1/P2 incidents and weekend escalations.
- **Golden Rule:** Never deploy a change you cannot roll back in under **5 minutes**.

## Rollback Standards

- Every production PR must specify its **fastest rollback path**:
  1. **Feature flag toggle** (preferred for Billing & Checkout changes).
  2. **Helm / Kubernetes rollout undo** (`kubectl rollout undo` via CI).
  3. **Git revert commit** on `main`.
- **Database migrations** must be backwards-compatible (expand-and-contract) so an app rollback never breaks on a missing column or renamed table.
