
# KFE Deferred Scope Register

**Status:** Scope guard only; not an active feature roadmap.  
**Authority:** KFE_BUSINESS_RULES_REGISTER.md and KFE_LAUNCH_MASTER_PLAN.md.

The current user-approved product includes the Phase 3 financial scope: separate Operating Breakeven and Full-Cost Breakeven, traffic-challan treatment, fixed-surplus Driver Target, effective-dated financial source inputs, actual loan repayment/prepayment history, and their input/correction/read-model acceptance. These items are active requirements and are not deferred backlog items.

## Explicitly deferred or out of scope unless separately approved

- Historical Fuel backfill, synthetic fills, inferred readings or fabricated historical odometer/fuel data. Current valid full-tank interval calculations remain active.
- Screenshot/OCR ride import and provider-specific extraction workflows.
- Route tracing, ride-distance calculations and continuous GPS tracking.
- General profitability projections or unrelated forecasting products beyond the approved Driver Target.
- A standalone accounting ledger or unrelated finance dashboard beyond the approved source forms and read-only Performance outputs.
- Separate notification products, alternate shells or unrelated workflows.

Historical records may remain in compatibility/recovery stores where required for backup/restore. Their presence alone does not reactivate an unrelated workflow. Approved legacy financial source records must not be discarded merely because an earlier simplified-scope migration retired their UI.

## Change rule

A new capability can enter scope only after explicit user approval and reconciliation of the business-rule register, calculation specification/source map, affected architecture/data contracts, tests and implementation plan.
