# Calculation Authority Matrix

**Status:** AUTHORITATIVE SUPPORTING MAP — formulas remain in `docs/KFE-CALCULATION-SPECIFICATION.md`; business meaning remains in `KFE_BUSINESS_RULES_REGISTER.md`.

| Concept | Authoritative source | Calculation owner | Period / unit | Failure behavior |
|---|---|---|---|---|
| Shift revenue | Eligible completed Trip fares + recorded cancellation fees | Domain revenue authority | ₹ / Shift reporting period | Missing required Trip facts are incomplete; missing cancellation fee is zero |
| Financial Revenue | Shift revenue plus recorded toll/parking treatment | Domain financial model | ₹ / selected reporting period | Preserve included/excluded treatment; never double count |
| Fuel actual | Canonical fuel logs | Domain performance calculation | ₹ / effective fuel-entry period | Invalid source rows excluded with explicit diagnostics; no fabricated input |
| Fuel cost/km | Qualified consecutive full-tank intervals | Fuel domain | ₹/km / interval | Incomplete or unsupported interval unavailable |
| Actual maintenance | Maintenance invoice/source records | Domain financial model | ₹ / effective/performed date | Source failure remains separate from provision |
| Maintenance projection | Validated historical interval-to-daily-km projection + approved rate | Domain/application projection | km/day and ₹ / effective date | Correction/retry/incomplete/unsupported-date reason preserved |
| Operating Breakeven | Approved operating costs; excludes traffic challans | Domain calculation | ₹ / approved monthly basis | Component-specific incomplete/unavailable |
| Full-Cost Breakeven | Approved operating + non-operating full-cost sources, including traffic challans | Domain calculation | ₹ / approved monthly basis | Each source read retains its own reason; no partial total marked complete |
| Traffic challans | Authoritative challan records | Full-Cost dependency only | ₹ / effective date and reporting month | Never included in Operating Breakeven |
| Financing/EMI obligation | Canonical loan terms plus confirmed `loan_transactions` (`EMI_PAYMENT` / `PREPAYMENT`) | Loan domain + finance application adapter | ₹ / obligation period and actual paid date | Incomplete loan facts or transaction-source failure make the dependent Full-Cost component incomplete |
| Compliance/renewal obligation | Compliance record validity and cost | Domain calculation | ₹ / validity overlap | Invalid/missing validity or cost is unavailable, not zero |
| Driver Target | Full-Cost Breakeven + fixed monthly surplus | Driver Target domain | ₹ / month | Requires complete Full-Cost and active-day evidence |
| Active days | Work/Shift plus assigned completed rides | Operational-date/domain service | count / 04:00 IST day | Missing evidence and zero active days are explicit states |
| Manual source effective date | User-entered business date | Form/application normalization + canonical repository | IST date | Required when applicable; never silently replaced with createdAt |
| Calculation snapshot | Canonical source snapshot with as-of boundary | Application snapshot coordinator | exact as-of instant | Mixed snapshots or source drift fail closed |

## Mandatory cross-cutting invariants

1. Domain calculations consume normalized canonical names, not legacy aliases.
2. Operating Breakeven and Full-Cost Breakeven are separate authorities/results.
3. Traffic challans are excluded from Operating Breakeven and included only in Full-Cost.
4. Full-Cost source reads are isolated; shared prerequisites are shared; failure reasons propagate only to dependent components.
5. Driver Target uses actual complete Full-Cost Breakeven and a fixed monthly surplus. Active days do not prorate the target.
6. Active-day classification uses Work/Shift plus assigned completed rides and the 04:00 IST operational date.
7. Manual business/effective dates are distinct from record creation/update timestamps.
8. Maintenance history remains independent of historical kilometre projection.
9. Browser and Room adapters must expose the same logical facts, effective dates, evidence states and results.
10. UI renders read models only and must not reproduce formulas.

## Evidence rule

This matrix is a requirements map, not a PASS report. Each row requires current calculation tests, relevant rendered UI evidence and end-to-end persistence evidence where applicable. Record exact commit/run identifiers in `docs/ACCEPTANCE_MATRIX.md`.
