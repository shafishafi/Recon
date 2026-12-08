# Northwind Release Policy

## Friday & Weekend Deployments

- **Friday merges to `main` are restricted.**
- Any Friday deploy requires:
  1. **Explicit sign-off from the active on-call engineer in `#ops-releases`**.
  2. **A documented, tested rollback plan** linked in the PR description.
- **Why this exists:** Unverified Friday deploys previously broke billing over the weekend, causing silent invoice failures and multi-hour incident recovery for the on-call rotation.

## Standard Merge Gates

- All PRs targeting `main` must pass CI checks (unit tests, integration tests, and typecheck).
- Changes touching `billing/`, `checkout/`, or `payments/` require review from at least one Billing domain owner.
