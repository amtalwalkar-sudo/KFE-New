# Phase 3 Financial Implementation and Closeout

**Status:** ACTIVE — IMPLEMENTATION UNDERWAY  
**Authority:** `KFE_BUSINESS_RULES_REGISTER.md`  
**Acceptance matrix:** `docs/ACCEPTANCE_MATRIX.md`

## Purpose

This document translates the approved Phase 3 decisions into implementation and evidence obligations. It does not invent or replace the detailed source-category/formula dependency plan. The business-rule register and the previously approved calculation dependency decisions remain authoritative for formula semantics.

## Closeout workstream 1 — Two distinct breakeven outputs

Required behavior:
- Provide separately named Operating Breakeven and Full-Cost Breakeven outputs.
- Operating Breakeven excludes traffic challans.
- Full-Cost Breakeven includes the approved full-cost source categories, including traffic challans.
- Preserve the approved cost basis: fixed EMI/compliance obligations where applicable, dynamic fuel and predictive maintenance per vehicle kilometre, plus qualifying pre-business recovery.
- Vehicle KM is end odometer minus start odometer; business-trip KM alone is not the dynamic-cost basis.
- Preserve the frozen historical maintenance allowance of ₹0.40/km, recovered over 12 date-to-date months from Business Start Date, and the predictive maintenance provision of ₹1.60/vehicle-km.
- Qualifying pre-business loan burden follows its approved 12-month date-to-date recovery from Business Start Date. It must not be double-counted as actual cash payment or current operating expense.
- Actual maintenance, provision, recovery and actual cash payments remain distinct. Toll/parking INCLUDED versus EXCLUDED treatment must follow BR-11 without double counting.
- Remove ambiguity from legacy aggregate totals and every existing presentation surface. No generic or unexplained “breakeven” value may be used where the distinction matters.
- Preserve exact source lineage, reporting period/effective date, completeness and as-of snapshot for each output.
- Missing, incomplete or unsupported inputs must not be silently estimated.

Evidence:
- Deterministic calculation vectors for both outputs, including traffic-challan inclusion/exclusion.
- Source-to-component dependency assertions.
- Regression coverage for zero, missing, partial and invalid source data.
- Rendered Performance screen showing the two outputs and their explanations distinctly.

## Closeout workstream 2 — Full-Cost source isolation

Required behavior:
- Each independent source read has its own success/failure result and reason.
- A failure reason is carried to the component that depends on that source; one failed read must not incorrectly mark unrelated components failed.
- Shared prerequisites remain shared and are not duplicated.
- Full-Cost must not fall back to a placeholder, inferred expense sum or stale cached total and present it as complete.
- Calculation tests and rendered screens must demonstrate the same component-specific failure semantics.

Evidence:
- Isolated source-read tests for success, empty, incomplete and failure cases.
- Shared-prerequisite tests proving one canonical read/normalization path.
- Application/read-model tests proving correct component-level failure propagation.
- Rendered Performance evidence for partial availability and recovery after retry.

## Closeout workstream 3 — Driver Target correctness

Required behavior:
- Driver Target achievement uses the real, complete Full-Cost Breakeven result.
- The target is a fixed monthly surplus above Full-Cost Breakeven. Do not prorate the monthly target by active days.
- Active days influence classification and averages only.
- Active-day evidence is derived from Work/Shift plus assigned completed rides and follows the 04:00 operational-date boundary.
- Missing/incomplete Full-Cost Breakeven, missing active-day evidence, zero active days, source failures, reconciliation mismatches and inconsistent calculation snapshots must never produce a false achievement.
- The target and its supporting values must be derived from one consistent as-of snapshot.

Evidence:
- Tests for missing/incomplete breakeven, missing evidence, zero active days, source failures, reconciliation and snapshot consistency.
- Boundary tests around the 04:00 operational-date change.
- Tests proving active days do not prorate the monthly target.
- Rendered Performance evidence for achieved, not achieved, incomplete and unavailable states.

## Closeout workstream 4 — Human-facing input, correction and cross-surface acceptance

Required behavior:
- Driver-facing UI contains relevant human-readable labels, dates, amounts, units and concise explanations only. No internal IDs, developer comments, debug text, table/store names or implementation labels.
- Applicable manual source entries require an explicit business/effective date, distinct from created/updated timestamps.
- Effective-date corrections must recalculate the correct historical/reporting period while retaining the original audit history.
- Create and correction flows preserve entered values on validation or persistence failure and report success only after authoritative commit.
- Correction preserves the source history/audit trail and updates dependent calculations using the corrected effective date.
- Historical interval-to-daily-kilometre projection is validated and integrated into Full-Cost only through its approved source contract.
- Maintenance history remains independent and recoverable; projection or calculation failure must not hide, overwrite or mutate Maintenance source records.
- Correction, retry, incomplete-interval and unsupported-date regressions are required.
- Browser–Room parity and backup/restore must preserve source values, effective dates, correction history, relationships and calculation inputs.

Evidence:
- Rendered Admin form evidence for create, invalid input, save, reopen and correction.
- Rendered Performance evidence after source entry/correction, including the changed reporting period where effective date changes.
- Browser–Room parity assertions on canonical records and derived results.
- Backup/export/restore assertions for the affected source records and audit history.

## Deferred item

Fuel historical maturation/backfill remains deferred until the preceding acceptance sequence is complete. This does not defer tests for current Fuel source integrity, full-tank interval validation, correction/retry behavior or the approved historical interval projection required by Full-Cost.

## Final-head verification

1. Finish the documentation reconciliation and independent verification preparation.
2. Incorporate only approved implementation changes.
3. Freeze and record the exact final implementation SHA.
4. Run all six required CI gates on that exact SHA:
   - canonical contract and architecture;
   - end-to-end conformance, persistence and recovery;
   - production PWA build/runtime and rendered UI smoke;
   - Capacitor Android sync and APK build;
   - exact-APK emulator smoke;
   - governance and UI-isolation.
5. Record exact workflow/run identifiers, job names, outcomes and artifact identity. A skipped/unavailable gate is not PASS.
6. Attach rendered UI evidence for the required input and correction paths to the acceptance record.
7. Close Phase 3 only when all six gates pass on the exact frozen SHA and the rendered UI input/correction evidence is complete.

Any implementation change after the freeze invalidates the prior final-head verification and requires a new freeze and complete six-gate run.

**Current evidence status:** no final head is frozen; six-gate final-head PASS is not yet demonstrated; rendered UI input/correction evidence is not yet complete. Phase 3 remains active.
