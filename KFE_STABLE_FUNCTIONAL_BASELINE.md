
# KFE Stable Functional Baseline

**Purpose:** Stable architecture and operational invariants. The current product boundary is defined by KFE_BUSINESS_RULES_REGISTER.md and KFE_LAUNCH_MASTER_PLAN.md; this baseline is subordinate to those current authorities.

## Current product boundary

1. **Ride workflow** — shift start/end in the PWA; ride actions through the PWA and native Android overlay.
2. **Timeline** — read-only view of saved rides, fuel records and four event GPS snapshots.
3. **Performance** — recorded operational metrics, separate Operating Breakeven and Full-Cost Breakeven outputs, and Driver Target using the actual complete Full-Cost result.
4. **Admin** — Business Setup, Vehicle, Driver, Compliance, Maintenance, Loan terms and canonical repayment/prepayment history, Maintenance/Compliance settlements, Driver Target, Breakeven inputs, Traffic Challans, settings, backup and recovery.
5. **Capacitor + PWA** — the PWA owns shared UI and workflow; native Capacitor code owns Android-specific behavior, including the overlay and native GPS capture.

## Ride and GPS invariants

- Shift start/end remain PWA-owned.
- The native overlay performs ride actions only while a shift is active.
- Capture one-shot GPS snapshots at going to pickup, trip cancellation, trip start and trip end.
- GPS capture must work offline. No continuous location tracking, route tracing or ride-distance calculation.
- Preserve capturedAt separately from the ride event timestamp eventAt.
- GPS capture must not block a ride action or invent a location.
- GPS capture never starts locality lookup. Only explicit Timeline pull-to-refresh may resolve eligible snapshots while online. New lookup is limited to the most recent seven days; successful names are saved permanently by snapshot ID.
- GPS fix acquisition is bounded to 30 seconds from the original event timestamp. An interrupted request may resume only on a later ride event, app open, or explicit GPS-status refresh while that window remains open. After expiry, discard the request and never attribute a later fix; no idle foreground service or timed retry.
- Timeline never mutates business facts. A saved verified locality is shown when available; otherwise valid stored coordinates remain visible without a connectivity check. Invalid coordinates or supplied accuracy worse than 75 metres are shown as Location unavailable.

## Data and reporting invariants

- Saved records remain authoritative. Views do not write business data or create parallel persistence paths.
- Preserve existing records during UI and code cleanup. Removing a retired feature must not delete its stored data.
- Recorded revenue comes from eligible completed-ride fares plus recorded cancellation fees. Cancellation remains distinct from a completed ride.
- Fuel spending includes recorded partial refills. Partial refills do not create a mileage interval. Current Fuel cost/km uses valid saved full-tank intervals; historical Fuel backfill remains deferred.
- Operating Breakeven excludes traffic challans. Full-Cost Breakeven includes them and remains unavailable when required source evidence is incomplete or failed.
- Driver Target uses a fixed monthly surplus above authoritative Full-Cost Breakeven. Active days affect classification and averages but do not prorate the monthly target. Active-day evidence uses Work/Shift plus assigned completed rides and the 04:00 IST operational date.
- Applicable manual source entries retain explicit business/effective dates distinct from created/updated timestamps.
- Maintenance history remains an independent source record; derived kilometre projections must not rewrite or hide it.

## Change discipline

- Keep UI shell, application workflows, domain rules and repositories uncoupled.
- Keep one canonical pathway for each active workflow; remove unused duplicate pathways and obsolete UI wiring.
- Do not add unapproved unrelated features.
- Historical PRs #115, #116, #117 and #412 are closed/merged and must not be reopened, unmerged or rewritten. Current Phase 3 work remains draft/unmerged in PR #420 until explicit authorization.

## Authorities

- Product/business scope: KFE_BUSINESS_RULES_REGISTER.md.
- Architecture and ownership boundaries: docs/KFE-ARCHITECTURE-CONTRACT.md.
- Canonical stored facts and preservation rules: docs/KFE-CANONICAL-DATA-CONTRACT.md.
- Calculation arithmetic/dependencies: docs/KFE-CALCULATION-SPECIFICATION.md.
- Current authority index: KFE-AUTHORITY-MAP.md.
