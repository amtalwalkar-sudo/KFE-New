
# KFE Working Rules

## Purpose

These rules govern development, audit, fixes, UX, native Android overlay work, data preservation and release verification. The repository is the project source of truth.

## Product scope — mandatory

KFE includes:
1. Ride and shift workflow.
2. Read-only Timeline and four event GPS snapshots.
3. Performance with recorded operational metrics, separate Operating Breakeven and Full-Cost Breakeven, and the approved fixed-surplus Driver Target.
4. Admin source forms for Business Setup, Vehicle, Driver, Compliance, Maintenance, Loan terms and canonical repayment/prepayment history, Maintenance/Compliance settlements, Driver Target, Breakeven inputs and Traffic Challans.
5. Capacitor + PWA, with native Android code responsible for Android-specific behavior including overlay and GPS capture.
6. Essential backup, restore and recovery.

The approved Phase 3 financial scope supersedes the simplified product boundary recorded in older revisions. Do not restore unrelated dormant features merely because a test, document, component or old module mentions them. Historical Fuel backfill, synthetic fuel records, route tracing, ride-distance calculations, continuous GPS tracking, general profitability projections, unrelated accounting products and separate notification workflows remain out of scope unless separately approved.

## Non-negotiable rules

1. Follow KFE_LAUNCH_MASTER_PLAN.md for sequence and gates; historical phase notes do not override current scope or status.
2. Use the cycle: **Audit → Document → Fix → Re-audit**.
3. Do not implement unrelated redesign during an audit.
4. Keep one canonical business pathway per active workflow.
5. Preserve saved business records when removing code or UI. Feature cleanup must not silently reset or migrate records destructively.
6. Keep PWA UI, application workflows, domain rules, repositories and native Android adapters uncoupled.
7. Shift start/end and driver setup remain PWA-owned. Native overlay handles ride actions only during an active shift.
8. GPS snapshots are one-shot and offline-capable at going to pickup, cancellation, trip start and trip end. GPS capture, startup and resume never initiate locality lookup. Only explicit Timeline pull-to-refresh may resolve eligible snapshots when online. No continuous tracking, route tracing, ride-distance calculation, automatic locality lookup/retry or background connectivity polling.
9. Do not claim a fix, audit, device verification, APK or green CI unless the corresponding evidence exists.
10. PRs #115, #116, #117 and #412 are closed/merged historical records; preserve their state. PR #420 remains draft/unmerged until explicit authorization.

## Single source of truth

**KFE_BUSINESS_RULES_REGISTER.md is the sole authoritative source for KFE business meaning and business-rule definitions.**

- KFE_LAUNCH_MASTER_PLAN.md — only document that defines phase sequence and launch gates.
- KFE-AUTHORITY-MAP.md is the governance index.
- docs/KFE-ARCHITECTURE-CONTRACT.md owns architecture and layer boundaries.
- docs/KFE-CANONICAL-DATA-CONTRACT.md owns stored facts, relationships and data preservation.
- KFE_LAUNCH_STATUS.md records current state.
- docs/KFE-CALCULATION-SPECIFICATION.md defines calculation arithmetic and dependencies under the business-rule register.
- Supporting documents, tests, UI and native adapters implement or verify these authorities but must not create competing rules.

## Canonical implementation paths

| Capability | Canonical path |
|---|---|
| Ride/shift workflow | src/domain/work/tripLifecycle.js → src/application/work/workService.js → src/repositories/shiftTripRepository.js |
| Fuel records | src/domain/work/fuel.js → src/application/work/fuel.js → src/repositories/fuelRepository.js |
| GPS event snapshots | src/application/location/eventLocationService.js and native Capacitor GPS plugin; event snapshots persist separately from ride facts |
| Timeline | src/application/timeline/activityTimelineReadService.js; locality resolution only through explicit Timeline pull-to-refresh |
| Performance | src/application/performance/phaseOnePerformanceService.js + src/application/performance/financePerformanceService.js → src/repositories/performanceRepository.js; one consistent source snapshot |
| Finance calculations | src/domain/performance/financePerformanceAdapter.js, src/domain/performance/breakevenOutputs.js, src/domain/performance/driverTarget.js, and canonical loan domain rules |
| Loan payments/prepayments | src/components/admin/LoanManagementPanel.vue → src/application/admin/loanRepaymentService.js → src/repositories/loanRepaymentRepository.js → loan_transactions |
| Admin source forms | src/application/admin/adminService.js → src/repositories/adminRepository.js |
| Android overlay | src/infrastructure/android/androidOverlayLifecycle.js → src/infrastructure/android/kfeOverlay.js → native KfeOverlayService |

## Audit discipline

- Discover current callers and tests before deleting a module.
- Remove obsolete UI, wiring, implementation, tests and documentation as one coherent change.
- Keep tests for in-scope workflows and data preservation; remove only tests that require genuinely retired features.
- After changes, run the canonical contract suite, PWA build, Android release gate and relevant governance gates.
- If CI fails, fix the failure rather than treating earlier passing checks as proof.

## Evidence standard

A result is not verified merely because source code appears correct, a contract test passes, CI is green or an APK artifact exists. If a gate requires runtime/device evidence, that evidence must actually exist.
