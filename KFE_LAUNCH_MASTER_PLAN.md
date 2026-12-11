# KFE Implementation Roadmap

**Status:** AUTHORITATIVE — CURRENT USER-APPROVED ROADMAP  
**Product/business authority:** `KFE_BUSINESS_RULES_REGISTER.md`  
**Architecture authority:** `docs/KFE-ARCHITECTURE-CONTRACT.md`  
**Canonical data authority:** `docs/KFE-CANONICAL-DATA-CONTRACT.md`  
**Driver-facing UI authority:** `docs/UI-UX-SHELL-CONTRACT.md`  
**Acceptance evidence:** `docs/ACCEPTANCE_MATRIX.md` and `docs/PHASE_3_FINANCIAL_CLOSEOUT.md`

## 1. Scope decision

The current user-approved product includes the Phase 3 financial requirements and the newer Driver Target / Full-Cost Breakeven decisions. These supersede the simplified product boundary recorded in older revisions of the business-rule register, canonical data contract, UI contract, Android gate, and launch status.

The following are active requirements, not historical or optional features:

- Separate Operating Breakeven and Full-Cost Breakeven outputs.
- Traffic challans are excluded from Operating Breakeven and included only in the Full-Cost view as the applicable non-operating cost.
- Full-Cost Breakeven must use isolated, authoritative source reads; each failure reason must reach the correct component while shared prerequisites remain shared.
- Driver Target achievement uses the real, complete Full-Cost Breakeven result.
- Driver Target is a fixed monthly surplus above Full-Cost Breakeven. Active days affect classification and averages; they do not prorate the monthly target.
- Active-day evidence is based on Work/Shift plus assigned completed rides and follows the 04:00 operational-date boundary.
- Manual source entries carry an explicit business/effective date, distinct from their created/recorded timestamp.
- Performance and Admin provide usable human-facing entry, correction, and explanation paths. Driver-facing screens show relevant human-readable information only; internal IDs, developer comments, implementation labels and diagnostics are not driver content.

The previous simplified scope and its statements that targets, breakeven and financial models are retired are superseded. Historical PRs and merged commits remain immutable history; this decision does not rewrite or unmerge them.

## 2. Phase sequence

| Phase | Name | Exit condition |
|---|---|---|
| 0 | Roadmap and authority reconciliation | Approved decisions are reconciled across authoritative documents; conflicts are explicitly superseded |
| 1 | Business rules and data-lineage audit | Inputs, formulas, periods, effective dates, exclusions and source owners are explicit |
| 2 | Business-rule defect correction | Accepted defects and regressions are fixed; Phase 2 final-head verification is recorded |
| 3 | Financial implementation and acceptance closeout | Four closeout workstreams are implemented and verified; rendered UI input/correction evidence exists; all six CI gates pass on the exact final head |
| 4 | Whole-application follow-on audit | Begins only after Phase 3 closeout conditions are demonstrably satisfied |

Phase 3 remains active. Do not mark it closed or start Phase 4 based on documentation changes alone.

## 3. Phase 3 closeout workstreams

The detailed checklist and evidence slots are in `docs/PHASE_3_FINANCIAL_CLOSEOUT.md` and `docs/ACCEPTANCE_MATRIX.md`. The closeout must cover:

1. Operating versus Full-Cost Breakeven contract, source lineage, traffic-challan treatment, and removal of ambiguous legacy totals across every presentation surface.
2. Full-Cost source isolation, component-specific failure reasons, shared prerequisites, and calculation/read-model consistency.
3. Driver Target correctness: actual Full-Cost Breakeven dependency, fixed monthly surplus rule, active-day evidence, 04:00 operational date, missing/zero/failure states, reconciliation and snapshot consistency.
4. Human-facing input and correction flows, explicit effective dates, maintenance history, historical interval-to-daily-kilometre projection, browser–Room parity, and backup/restore where affected.

Fuel historical maturation/backfill remains deferred until the preceding acceptance sequence is complete. Do not use that deferral to omit current Fuel correctness, source isolation, or already-approved acceptance tests.

## 4. Verification and freeze rule

Documentation reconciliation and independent verification preparation proceed together. Once the authoritative documents are reconciled:

1. Incorporate only the remaining approved changes.
2. Freeze and record the exact implementation head SHA.
3. Run all six required CI gates against that exact SHA.
4. Verify rendered Performance and Admin screens for the required input, validation, correction, failure, empty and success paths.
5. Verify browser–Room parity and backup/restore for affected records.
6. Record gate names, run identifiers, outcomes, rendered evidence, and unresolved limitations against the frozen SHA.

A skipped, unavailable, stale-head, or unrelated workflow is not a pass. Any source change after the freeze invalidates the previous final-head verification and requires a new freeze and complete six-gate run.

**Completion is conjunctive:** (a) all six required CI gates pass on the exact frozen implementation head, and (b) rendered UI acceptance evidence covers the required input and correction paths. Until both are true, report **IMPLEMENTATION UNDERWAY**.

## 5. Historical GitHub state

PRs #115, #116, #117 and #412 are closed and merged in GitHub. Their actual state is historical fact and must not be rewritten. Their merged code is part of repository history; it is not proof that the current approved financial requirements are implemented or accepted.

## 6. Change control

- The business-rule register owns business meaning; `docs/KFE-CALCULATION-SPECIFICATION.md` owns arithmetic, units, period rules and formula dependencies.
- `docs/CALCULATION-AUTHORITY-MATRIX.md` maps each financial concept to its canonical source, owner and evidence state.
- The canonical data contract owns stored facts, relationships, timestamps and effective-date semantics.
- The architecture contract owns layer and platform boundaries.
- The UI/UX & Shell Contract owns driver-facing presentation and interaction requirements.
- The acceptance matrix records test cases and evidence; it does not redefine formulas.
- The launch status records progress only and cannot declare a gate passed without evidence.
- Do not expand scope beyond the approved requirements above without explicit user approval.
