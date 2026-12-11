
# KFE PWA Form Save Path Matrix

**Status:** Current active form/save-path reference.  
**Authority:** KFE_BUSINESS_RULES_REGISTER.md, docs/KFE-CANONICAL-DATA-CONTRACT.md and docs/KFE-ARCHITECTURE-CONTRACT.md.

## Active surfaces

- / — Work / rides workflow.
- /timeline — read-only rides and fuel history; locality lookup is user-triggered by pull-to-refresh only.
- /performance — read-only operational and financial read model, with separate Operating Breakeven, Full-Cost Breakeven and Driver Target outputs.
- /admin — canonical source forms, Loan repayment workspace and recovery settings.

## Admin source forms

| Form | Canonical store | Save path / business purpose |
|---|---|---|
| Business Setup | settings | AdminSourceForm → AdminView → AdminService → AdminRepository; includes Business Start Date |
| Vehicle | vehicles | Shared Admin form path; vehicle identity, acquisition date and opening odometer |
| Driver | drivers | Shared Admin form path; identity and vehicle assignment |
| Compliance | compliance_records | Shared Admin form path; effective validity dates and recorded cost |
| Maintenance | maintenance_records | Shared Admin form path; actual maintenance facts, date, odometer and cost |
| Loan | loans | Shared Admin form path; lender, principal, tenure, start/first-EMI dates and annual interest rate |
| Maintenance / Compliance Payment | settlements | Shared Admin form path; payment direction/type, source record, effective payment date and amount |
| Driver Monthly Target | driver_targets | Shared Admin form path; driver, effective date, fixed monthly surplus and status |
| Breakeven Planning | break_even_inputs | Shared Admin form path; effective-dated maintenance provision inputs |
| Traffic Challan | traffic_challans | Shared Admin form path; vehicle, effective challan date, description/reference and amount |

Loan EMI payment and prepayment entry/correction are not duplicate Admin forms. They use the canonical Loan workspace:
LoanManagementPanel → LoanRepaymentService → LoanRepaymentRepository → loan_transactions.
Confirmed EMI_PAYMENT and PREPAYMENT records retain their actual payment dates, stable identities and audit history. Corrections update the canonical transaction and are reflected by the shared Performance snapshot.

Every successful save writes through the canonical repository and mutation/audit boundary. A form draft clears only after a confirmed save or explicit confirmed discard. Editing a record preserves unrelated legacy fields. Applicable manual inputs have explicit business/effective dates distinct from created/updated timestamps.

## Work and GPS

- PWA owns shift start/end and shared workflow presentation.
- PWA and native overlay route ride actions through the same canonical lifecycle and preserve one Trip identity.
- Native overlay handles ride actions only while a shift is active.
- Capture one-shot GPS snapshots for going to pickup, cancellation, trip start and trip end. Keep provider capturedAt separate from event eventAt.
- GPS capture is offline-capable and does not start continuous tracking or route-distance calculations.
- Timeline locality lookup runs only after a user pull-to-refresh while online. No automatic locality retry, polling or queued resolution.

## Timeline and Performance

- Timeline reads saved records and never mutates business facts.
- Performance reads one consistent operational/financial source snapshot. Source failures remain component-specific.
- Operating Breakeven excludes traffic challans; Full-Cost Breakeven includes them.
- Driver Target uses the actual complete Full-Cost result and a fixed monthly surplus. Active days affect classification/averages only, not monthly target proration.
- Current Fuel cost/km uses valid saved full-tank intervals; historical Fuel backfill remains deferred.

## Preservation

Canonical loan transaction history, Driver Target, Breakeven inputs, challans, settlements, correction history and calculation snapshots must survive backup/restore where recoverable. Legacy finance payloads remain recoverable and are not discarded merely because an older simplified-scope migration marked their UI retired.
