# KFE Implementation Roadmap

**Status:** Authoritative  
**Authority:** This is the only document that defines phase sequence, entry/exit gates and launch sequence.  
**Business rules:** `KFE_BUSINESS_RULES_REGISTER.md`  
**Calculation authority:** `docs/KFE-CALCULATION-SPECIFICATION.md`  
**Calculation source map:** `docs/CALCULATION-AUTHORITY-MATRIX.md`  
**Acceptance evidence:** `docs/ACCEPTANCE_MATRIX.md` and `docs/PHASE_3_FINANCIAL_CLOSEOUT.md`

## Scope decision

The current user-approved product includes the Phase 3 financial requirements and the newer Driver Target / Full-Cost Breakeven decisions. These supersede the simplified product boundary recorded in older revisions of the business-rule register, canonical data contract, UI contract, Android gate and launch status.

Active requirements include:
- Separate Operating Breakeven and Full-Cost Breakeven outputs.
- Traffic challans excluded from Operating Breakeven and included in Full-Cost Breakeven.
- Full-Cost source reads isolated, with component-specific failure reasons and shared prerequisites.
- Driver Target achievement based on the actual, complete Full-Cost Breakeven result.
- Fixed monthly surplus above Full-Cost Breakeven; active days affect classification and averages, but do not prorate the monthly target.
- Active-day evidence from Work/Shift plus assigned completed rides, using the 04:00 IST operational-date boundary.
- Explicit business/effective date for applicable manual source entries, separate from record creation/update timestamps.
- Driver-facing UI displays relevant human-readable information only, not internal IDs, developer comments, debug text or implementation details.

Older accepted business rules not in conflict remain in force, including Business Start Date, opening odometer, historical maintenance recovery, maintenance provision, financing, compliance, toll/parking treatment, provisions and recovery semantics. See the business-rule register and calculation specification.

## Phase sequence

| Phase | Name | Exit condition |
|---|---|---|
| 0 | Roadmap Control | One authoritative roadmap/status/business-rule hierarchy; no competing authority |
| 1 | Business Rules Audit | Business facts, formulas, source owners, effective dates and exclusions audited |
| 2 | Fix Business-Rule Defects | Confirmed rule defects corrected and verified on final Phase 2 head |
| 3 | Financial Implementation and Business Rules Re-Audit | Approved financial implementation, four closeout workstreams, rendered UI input/correction evidence and six exact-head CI gates complete |
| 4 | Whole-Application Architecture Audit | Starts only after Phase 3 exit conditions are demonstrated |
| 5 | Architecture and Product Cleanup | Approved architecture findings corrected without changing business meaning |
| 6 | Operational Re-Audit | Cross-surface operational behavior re-audited |
| 7 | Data/Recovery Gate | Canonical data, migration, backup and restore verified |
| 8 | Security/Permissions Gate | Permissions and security boundaries verified |
| 9 | Production Configuration Gate | Production PWA, Android configuration, signing and release settings verified |
| 10 | Release Candidate Freeze | Exact release candidate and artifacts frozen |
| 11 | Controlled Real-World / Physical-Device Pilot | Required physical-device scenarios executed and recorded |
| 12 | Pilot Reconciliation | Pilot data and operational findings reconciled |
| 13 | Final Release Gate | All release evidence accepted; explicit release authorization |

## Phase 3 closeout workstreams

See `docs/PHASE_3_FINANCIAL_CLOSEOUT.md` for detailed requirements and `docs/ACCEPTANCE_MATRIX.md` for evidence status.

1. Separate Operating Breakeven and Full-Cost Breakeven; preserve challan treatment; remove legacy total ambiguity across presentation surfaces.
2. Full-Cost source isolation, component-specific failure reasons, shared prerequisites and consistent as-of snapshot.
3. Driver Target correctness: actual Full-Cost dependency, fixed monthly surplus, active-day evidence, 04:00 operational date, missing/zero/failure states, reconciliation and snapshot consistency.
4. Human-facing input/correction flows, explicit effective dates, Maintenance history independence, historical interval-to-daily-km projection, browser–Room parity and backup/restore.

Fuel historical maturation/backfill remains deferred until the preceding acceptance sequence is complete. This does not defer current Fuel source integrity or approved interval-validation tests.

## Phase 0 — Roadmap Control

- This file is the only phase-sequence authority.
- `KFE_LAUNCH_STATUS.md` records state only.
- `KFE_WORKING_RULES.md` records execution/governance policy only.
- `KFE_LAUNCH_BACKLOG.md` records deferred items only.
- The business-rule register defines business meaning; the calculation specification defines arithmetic.
- Historical PRs and merged commits remain immutable history and do not override the current approved scope.

## Phase 3 — Financial Implementation and Business Rules Re-Audit

Phase 3 remains active until the full closeout sequence is proven. Documentation reconciliation and independent verification preparation proceed together. After documents are reconciled, incorporate only approved implementation changes, freeze the exact implementation head, and run the complete acceptance sequence.

Do not start Phase 4 early. Do not expand scope beyond the approved requirements.

## Phase 9 — Production Configuration Gate

This gate remains part of the later release sequence. It is not a substitute for Phase 3 financial acceptance.

- Production PWA configuration and runtime must be verified.
- Capacitor Android configuration, signing and APK identity must be verified.
- No embedded secrets or debug-only production configuration.
- Backup/restore and recovery settings must be verified.
- Required production configuration contracts and workflow evidence must pass on the candidate head.

## Phase 10 — Release Candidate Freeze

Freeze the exact source commit and exact APK/artifact identity. Any source change after freeze invalidates the prior verification and requires a new freeze and rerun of affected/full gates as defined by the release protocol.

## Phase 11 — Controlled Real-World / Physical-Device Pilot

Physical Android/phone testing is part of Phase 11 and is separate from automated CI. It must cover the required native GPS, permission, offline, retry, locality, overlay, Work, Timeline, Performance, Admin and backup scenarios on the exact candidate build.

## Phase 12 — Pilot Reconciliation

Reconcile pilot operational records, source data, calculation outputs, device evidence and any defects. Do not infer success from a build or emulator-only evidence.

## Phase 13 — Final Release Gate

Release requires all preceding phase exits, exact source/artifact identity, required CI, physical-device and pilot reconciliation evidence, and explicit user authorization.

## Verification and Phase 3 freeze rule

Documentation reconciliation and independent verification preparation proceed together. Once the authoritative documents are reconciled:

1. Incorporate only remaining approved changes.
2. Freeze and record the exact implementation head SHA.
3. Run all six required CI gates against that exact SHA.
4. Verify rendered Performance and Admin screens for required input, validation, correction, failure, empty and success paths.
5. Verify browser–Room parity and backup/restore for affected records.
6. Record gate names, run identifiers, outcomes, rendered evidence and unresolved limitations against the frozen SHA.

A skipped, unavailable, stale-head or unrelated workflow is not a pass. Any source change after freeze invalidates prior final-head verification.

**Phase 3 completion is conjunctive:** (a) all six required CI gates pass on the exact frozen implementation head, and (b) rendered UI acceptance evidence covers required input and correction paths. Until both are true, report **IMPLEMENTATION UNDERWAY**.

## Historical GitHub state

PRs #115, #116, #117 and #412 are closed and merged in GitHub. Their actual state is historical fact and must not be rewritten. Their merged code is not proof that the current approved financial requirements are implemented or accepted.

## Change control

- Business meaning: `KFE_BUSINESS_RULES_REGISTER.md`.
- Calculation arithmetic/dependencies: `docs/KFE-CALCULATION-SPECIFICATION.md`.
- Calculation source map: `docs/CALCULATION-AUTHORITY-MATRIX.md`.
- Stored facts, relationships, timestamps and effective dates: `docs/KFE-CANONICAL-DATA-CONTRACT.md`.
- Layer/platform boundaries: `docs/KFE-ARCHITECTURE-CONTRACT.md`.
- Driver-facing presentation/interaction: `docs/UI-UX-SHELL-CONTRACT.md`.
- Acceptance evidence: `docs/ACCEPTANCE_MATRIX.md`.
- Launch status records progress only; it cannot declare a gate passed without evidence.
- Do not expand scope without explicit user approval.
