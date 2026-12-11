# KFE Acceptance Matrix

**Status:** ACTIVE — evidence register for the approved Phase 3 scope  
**Business-rule authority:** `KFE_BUSINESS_RULES_REGISTER.md`  
**Phase 3 closeout:** `docs/PHASE_3_FINANCIAL_CLOSEOUT.md`

A PASS must identify the exact commit, test/CI run or rendered artifact that proves it. A source assertion, old green workflow, or test on another commit is not evidence for the final implementation head.

## Calculation and source acceptance

| ID | Area | Required acceptance | Evidence required | Status |
|---|---|---|---|---|
| FIN-01 | Operating Breakeven | Uses approved operating sources and excludes traffic challans | Deterministic vectors and source lineage | PENDING |
| FIN-02 | Full-Cost Breakeven | Uses complete approved full-cost sources and includes traffic challans | Deterministic vectors and source lineage | PENDING |
| FIN-03 | Output distinction | No ambiguous legacy breakeven total across Performance/presentation surfaces | Contract and rendered screen evidence | PENDING |
| FIN-04 | Source isolation | Independent reads preserve individual failure reasons | Calculation and application tests | PENDING |
| FIN-05 | Shared prerequisites | Common prerequisites are shared, not duplicated | Read-count/contract tests | PENDING |
| FIN-06 | Partial availability | One failed source affects only dependent component(s) | Tests plus rendered failure-state evidence | PENDING |
| FIN-07 | Incomplete data | Missing/partial/invalid inputs never become fabricated complete totals | Adversarial calculation vectors | PENDING |
| FIN-08 | Snapshot consistency | Inputs and outputs use one consistent as-of snapshot | Snapshot/reconciliation tests | PENDING |
| FIN-09 | Vehicle KM basis | Dynamic breakeven costs use end odometer minus start odometer, not business-trip KM alone | Calculation vectors and movement reconciliation | PENDING |
| FIN-10 | Maintenance history recovery | Opening odometer × ₹0.40/km; 12 date-to-date months from Business Start Date | Boundary-date and recovery vectors | PENDING |
| FIN-11 | Predictive maintenance | ₹1.60 per applicable vehicle km, distinct from actual maintenance invoices | Calculation vectors and Admin input evidence | PENDING |
| FIN-12 | Pre-business loan recovery | Qualifying burden uses 12 date-to-date months; actual payments not double-counted | Loan/recovery reconciliation vectors | PENDING |
| FIN-13 | Actuals vs provisions | Actual expenses, provisions, recovery and cash payments remain distinct | Financial fact model tests | PENDING |
| FIN-14 | Toll/parking | INCLUDED/EXCLUDED treatment follows BR-11 without double counting | Treatment vectors and rendered labels | PENDING |
| FIN-15 | Challan separation | Traffic challans are excluded from Operating and included in Full-Cost only | Side-by-side calculation vectors | PENDING |
| DT-01 | Full-Cost dependency | Driver Target uses actual complete Full-Cost Breakeven | Domain/application tests | PENDING |
| DT-02 | Fixed monthly target | Monthly surplus is not prorated by active days | Boundary and arithmetic tests | PENDING |
| DT-03 | Active-day evidence | Work/Shift plus assigned completed rides are the evidence source | Domain/application tests | PENDING |
| DT-04 | Operational date | Active-day classification follows 04:00 IST boundary; events before it belong to the prior operational date | Before/at/after boundary tests | PENDING |
| DT-08 | Active-day averages | Average guidance uses qualifying active days without changing fixed monthly target | Average and zero-active-day tests | PENDING |
| DT-05 | Missing/zero states | Missing breakeven/evidence and zero active days cannot create false achievement | Regression tests and rendered states | PENDING |
| DT-06 | Reconciliation | Source/result reconciliation is consistent | Reconciliation tests | PENDING |
| DT-07 | Failure propagation | Source failures reach the correct Driver Target component | Failure-path tests | PENDING |

## Input, correction and UI acceptance

| ID | Area | Required acceptance | Evidence required | Status |
|---|---|---|---|---|
| UI-01 | Human-readable content | Driver sees relevant labels, dates, amounts, units and explanations only | Rendered Performance/Work capture and semantic assertions | PENDING |
| UI-02 | No internal detail | No developer comments, internal IDs, store names, debug text or implementation labels in driver UI | Rendered screen assertions | PENDING |
| UI-03 | Manual effective date | Applicable manual entry requires explicit business/effective date distinct from created/updated time | Rendered form and persisted-record assertion | PENDING |
| UI-11 | Challan input | Traffic challan entry captures amount, vehicle and effective business date | Rendered Admin form and persistence assertion | PENDING |
| UI-04 | Create flow | Valid source entry commits through canonical path | Rendered UI plus persisted-record assertion | PENDING |
| UI-05 | Validation | Invalid/missing required values and dates are rejected clearly | Rendered validation evidence | PENDING |
| UI-06 | Correction flow | Existing value/date can be corrected; history/audit is preserved | Rendered UI plus audit/persistence assertions | PENDING |
| UI-07 | Failure recovery | Form preserves entered values after recoverable failure; no false success | Rendered failure/retry evidence | PENDING |
| UI-08 | Downstream recalculation | Corrected effective date/value changes the correct period and dependent result | End-to-end evidence | PENDING |
| UI-09 | Maintenance independence | Full-Cost projection does not mutate or hide Maintenance history | Repository and rendered Admin tests | PENDING |
| UI-10 | Historical km projection | Interval-to-daily-km projection handles correction, retry, incomplete interval and unsupported date | Domain and application regression tests | PENDING |

## Cross-platform and recovery acceptance

| ID | Area | Required acceptance | Evidence required | Status |
|---|---|---|---|---|
| DATA-01 | Browser–Room parity | Source facts, effective dates, relationships and derived outputs agree | Cross-runtime integration test | PENDING |
| DATA-02 | Backup/export | Approved source facts and audit history are included | Backup artifact inspection and tests | PENDING |
| DATA-03 | Restore | Restore preserves records, effective dates, relationships and calculation inputs | Restore test and reconciliation | PENDING |
| DATA-04 | Fuel boundary | Current full-tank interval integrity remains correct; historical backfill remains deferred | Regression suite and status record | PENDING |

## Six required CI gates

Record each gate against the exact frozen final implementation SHA. The gate names below define the six acceptance categories; record the actual workflow/job names and run URLs from GitHub.

| Gate | Required category | Exact-head result |
|---|---|---|
| CI-1 | Canonical contracts and architecture | NOT RUN / NOT VERIFIED |
| CI-2 | End-to-end conformance, persistence and recovery | NOT RUN / NOT VERIFIED |
| CI-3 | Production PWA build/runtime and rendered UI smoke | NOT RUN / NOT VERIFIED |
| CI-4 | Capacitor Android sync and APK build | NOT RUN / NOT VERIFIED |
| CI-5 | Exact-APK emulator smoke | NOT RUN / NOT VERIFIED |
| CI-6 | Governance and UI isolation | NOT RUN / NOT VERIFIED |

## Final acceptance record

- Final implementation SHA: **NOT FROZEN**
- CI workflow/run identifiers: **PENDING**
- Six gates on exact SHA: **NOT VERIFIED**
- Rendered input and correction evidence: **PENDING**
- Browser–Room parity: **PENDING**
- Backup/restore: **PENDING**
- Phase 3 decision: **IMPLEMENTATION UNDERWAY — NOT CLOSED**

Phase 3 may be marked complete only when all six CI gates pass on the exact frozen final SHA and rendered UI evidence covers the required input and correction paths.
