# KFE End-to-End Conformance Matrix

**Status:** Supporting conformance/evidence contract.  
**Authority:** `KFE-AUTHORITY-MAP.md`; this matrix does not redefine business or architecture rules.

## Enforcement principle

A requirement is conformant only when it has a canonical owner, an implementation path, executable regression evidence, cross-runtime evidence where applicable, recovery/idempotency evidence where needed, and the correct release proof level.

## 11-step method

| Step | Conformance requirement | Required evidence | Gate |
|---|---|---|---|
| 1 | Frozen requirements become executable contracts | End-to-end conformance and layer-specific contracts | CI |
| 2 | One canonical record model and lifecycle invariants | PWA WorkService/ShiftTripRepository and native command/persistence contracts | CI |
| 3 | PWA ↔ Android parity | Shared lifecycle rules, native adapter invariants, event synchronization and overlay reconstruction | CI + emulator |
| 4 | Complete Work state machine | Deterministic Golden Ride across PWA and native adapter paths | CI |
| 5 | Interruption/recovery | Durable native action journal, atomic native canonical commits, complete paginated native reads, PWA synchronization/acknowledgement and reload recovery | CI + emulator |
| 6 | Identity invariants | Stable Shift/Trip/snapshot IDs, idempotency keys, stale-command rejection and fare/cancellation association | CI + emulator |
| 7 | Calculation convergence | Current full-tank Fuel rate, Operating Breakeven, Full-Cost Breakeven with challan separation, fixed-surplus Driver Target, 04:00 active-day evidence, source-failure propagation, PWA/native parity and loan transaction effects | CI + rendered UI evidence |
| 8 | Requirement → implementation → test → evidence coverage | This matrix and executable coverage assertions | CI |
| 9 | Proof levels are separated | Repository, emulator and physical-device evidence explicitly tracked | CI/release + device gate |
| 10 | Golden Ride | Shift start, multiple completed/cancelled rides, fare/skip, fuel entry and PWA shift end | CI + emulator |
| 11 | Release enforcement | Conformance suite is part of the consolidated test/build gate | CI |

## Canonical cross-runtime model

```
Business / lifecycle / data authority
                 ↓
          Shared domain rules
                 ↓
   ┌─────────────┴──────────────┐
   ↓                            ↓
PWA Work command adapter    Android overlay command adapter
   ↓                            ↓
IndexedDB repository        Native SQLite transaction
   ↓                            ↓
   └────── canonical record model ──────┘
                 ↓
     Native event synchronization
                 ↓
 PWA read projection / Timeline / Performance
```

The two physical stores are platform-specific persistence adapters. They do not create two business histories or competing business rules. Shift start/end remain PWA-owned. PWA-originated Android ride transitions and Android overlay ride commands use the same guarded native SQLite lifecycle transaction. Overlay commands must remain durable and executable while the WebView is unavailable; PWA replay synchronizes and acknowledges native events, it is not a prerequisite for the native commit.

## Golden Ride scenario

```
PWA START SHIFT (opening odometer)
→ SHIFT ACTIVE
→ GO TO PICKUP (PWA or native overlay)
→ START RIDE
→ END RIDE
→ FARE SAVE OR EXPLICIT SKIP
→ NEXT RIDE OR CANCELLATION
→ CANCEL FEE SAVE (if applicable)
→ END SHIFT (PWA; closing odometer)
→ REOPEN / RECONSTRUCT FROM CANONICAL RECORDS
```

The scenario verifies:
- one stable Trip ID from pickup through completion and fare; cancellation remains terminal on that same canonical Trip ID;
- cancellation is terminal and cannot become completion;
- native overlay commits durably before acknowledging the visible action;
- PWA replay is idempotent synchronization, not a second business commit;
- fare and cancellation fee remain distinct source facts;
- Shift revenue follows the single domain rule, with a transactionally mirrored native projection;
- GPS is optional event evidence and never blocks a ride transition or changes its business timestamp;
- only the four event snapshots exist; no continuous tracking, route trace or ride-distance calculation;
- no personal/dead-kilometre classification, gap allocation, reconciliation or shift-review workflow exists in the current product;
- reload/restart reconstructs state from canonical persistence rather than a rendered screen.

## Proof levels

### Level A — Repository/CI

- domain transition and calculation rules;
- PWA application/repository path;
- native command and atomic persistence path;
- plugin registration and event synchronization;
- recovery/idempotency contracts;
- production PWA build, Capacitor sync and Android APK build.

### Level B — Android emulator

- exact APK installation;
- native plugin registration;
- overlay lifecycle and durable native commits;
- notification/foreground-service behavior;
- event replay, process interruption and PWA reconstruction where emulator-supported.

### Level C — Physical Android device

- real four-event GPS capture with screen/background conditions;
- offline operation and permission denial;
- real overlay swipe/touch behavior;
- OEM background restrictions and restart recovery;
- locality correctness using trusted location references;
- exact release APK on the target phone.

A passing repository or emulator gate does **not** substitute for Level C evidence.

## Failure rule

Any uncovered requirement, competing business authority, stale identity path, missing recovery evidence or missing required proof level keeps conformance open. A skipped gate is not a pass.

## Evidence record

Retain commit SHA, CI run/jobs, exact APK SHA-256, emulator output, runtime smoke output and physical-device acceptance record.

## Phase 3 financial conformance

The approved financial scope is part of the current product and is tested alongside the operational lifecycle:
- Operating Breakeven and Full-Cost Breakeven are distinct outputs; challans are excluded from Operating and included in Full-Cost only.
- Full-Cost reads use one consistent as-of snapshot, isolate independent failures and preserve each component's source reason.
- Driver Target uses the actual complete Full-Cost result and a fixed monthly surplus. Active-day classification uses Work/Shift plus assigned completed rides and the 04:00 IST operational date; active days do not prorate the monthly target.
- Loan EMI payments and prepayments use canonical loan_transactions; actual payment dates, corrections and audit history affect the same derived loan position.
- Admin source forms use explicit effective dates and canonical mutation/audit persistence. Performance and Admin display human-readable labels, never internal store names or record IDs.
- Browser–Room parity, Maintenance-history independence, historical interval-to-daily-kilometre projection and backup/restore remain explicit acceptance requirements. Historical Fuel backfill remains deferred.
