# KFE Business Rules Register

**Status:** AUTHORITATIVE — SOLE BUSINESS-RULE AUTHORITY

This register is the sole business-rule authority. The current approved product includes operational workflows and the financial calculations described below. Earlier statements retiring Driver Target, Operating Breakeven and Full-Cost Breakeven are superseded by the user's explicit approval on 2026-12-11.

## 1. Product boundary

KFE includes:
1. The canonical Work/Shift/Trip workflow and read-only Timeline.
2. Performance with recorded operational metrics, Operating Breakeven, Full-Cost Breakeven and Driver Target.
3. Admin source records and forms needed by those calculations, including Fuel, Maintenance, Compliance, vehicle/driver and applicable finance inputs.
4. The PWA and native Android adapters, with one logical business/data authority.

The financial scope is explicit and bounded by this register. Do not add unrelated forecasts, speculative models, or unapproved financial products. Loan EMI remains a read-only estimate from saved principal, tenure and annual interest rate; it is not a payment schedule or ledger.

## 2. Ownership and architecture

- The PWA owns the shared UI and shift start/end workflow.
- Capacitor/native Android owns Android-specific behavior, including the native overlay and native GPS capture.
- The native overlay handles ride actions only while a shift is active.
- Domain/business rules and persistence must not be duplicated in presentation components.
- Admin forms save authoritative facts. Read-only screens consume saved facts and must not mutate them.
- Loan EMI is derived, never stored as an authoritative fact. Use the fixed-rate monthly EMI formula from principal, tenure in months and annual interest rate. A missing or blank interest rate is invalid; zero interest is valid only when explicitly entered as 0. Do not add amortization schedules, payment history, remaining-balance tracking, prepayments, payment allocation or a loan ledger.
- Preserve existing user records when simplifying code. Code cleanup must not silently reset or migrate business data destructively.

## 3. Ride workflow

- Keep one canonical ride lifecycle across the PWA and native overlay.
- Ride actions must not create duplicate trips or duplicate business outcomes when retried.
- Shift start and shift end remain PWA-owned.
- The native overlay can perform ride actions only within an active shift.
- A cancellation remains a cancellation and must not be represented as a completed ride.
- A ride may be cancelled only after pickup has been requested and before START RIDE commits. Once the ride has started, the active Trip must be completed; cancellation is not an alternate terminal path.
- Fare and cancellation fee remain distinct recorded facts. Trip revenue is supporting detail; Shift revenue is the canonical projection of eligible completed-trip fares and recorded cancellation fees. A missing cancellation fee contributes zero.

## 4. GPS event snapshots

Capture a one-shot GPS snapshot for these four ride events:
- Going to pickup (PICKUP_START).
- Ride cancellation (TRIP_CANCELLED).
- Trip start (TRIP_START).
- Trip end (TRIP_END).

Rules:
- GPS capture must work offline and must not require continuous tracking.
- Each event requests fresh fixes immediately at approximately three-second intervals, with a maximum window of 30 seconds measured from that event's original timestamp. Accept only a provider fix at or after the event and before the window expires; when accuracy is supplied it must be 75 metres or better. If accuracy is missing, preserve the coordinate as an unverified fix but do not reverse geocode it. A pending event may resume on a later ride event, app open, or explicit GPS-status refresh only while its original window remains open. Once expired, discard it rather than attaching a later location. No idle foreground service or timed retry is allowed.
- Preserve provider capture timestamp (capturedAt) separately from ride event timestamp (eventAt); do not change established ride timestamp behavior.
- Missing permissions or an unavailable fix must not block the ride action or fabricate coordinates.
- Persist event snapshots independently from ride business facts.
- Timeline is read-only and must not mutate ride records.
- GPS snapshot capture never starts reverse geocoding. The PWA resolves all four event types only after an explicit Timeline pull-to-refresh, without blocking ride actions. New reverse geocoding is restricted to event timestamps within the latest seven days.
- Save successful locality names permanently in PWA IndexedDB by canonical snapshot ID; do not silently overwrite them. Native Android stores coordinates only.
- Show a saved verified locality when available; otherwise show valid stored coordinates without checking connectivity. Only explicit Timeline pull-to-refresh checks connectivity and attempts locality resolution. No automatic connectivity polling, locality retry loop, or background locality queue.
- Show only provider-verified locality names. Reject missing accuracy, invalid coordinates, distant provider results, and broad-only results. Never guess or fabricate a locality.
- A cancellation snapshot is not a drop-off location.

## 5. Timeline

- Timeline displays saved rides and fuel records for the selected period.
- Cancelled rides remain visible and are clearly labelled as cancelled.
- Do not calculate ride-distance metrics because ride distance is not an authoritative recorded input.
- Show a saved pickup/drop locality only when reliably resolved; otherwise show valid stored coordinates. Invalid coordinates or supplied accuracy worse than 75 metres remain `Location unavailable`. Timeline never checks connectivity just to decide what to display.
- Fuel spending includes recorded partial refills. Fuel cost per kilometre is calculated only from consecutive valid full-tank odometer readings. Partial refills do not create a mileage interval. Fuel entry requires an explicitly entered odometer; blank input must not be coerced to zero. Soft-deleted fuel rows never contribute to spending or intervals.
- Timeline must not invent or backfill business facts.

## 6. Performance and financial calculations

Performance consumes authoritative application read models. Presentation must not reproduce formulas or substitute incomplete/placeholder totals.

### 6.1 Recorded operating metrics

- Recorded revenue from eligible completed-trip fares and recorded cancellation fees.
- Completed ride count.
- Recorded fuel spending, including valid partial refills.
- Fuel cost per kilometre from valid consecutive full-tank readings.
- Income after fuel = recorded revenue − recorded fuel spending.

Retain the existing shift-period attribution rules: linked trip revenue and completed rides follow the linked Shift's reporting period; an ongoing Shift uses its start timestamp; legacy unlinked Trips use their completion/cancellation event timestamp, falling back to start. Fuel spending and intervals use their recorded fuel-entry/interval dates.

### 6.2 Operating Breakeven and Full-Cost Breakeven

These are two separate outputs with separately named totals, explanations and acceptance tests.

- **Operating Breakeven** includes the approved operating cost categories and excludes traffic challans.
- **Full-Cost Breakeven** includes the approved full-cost categories, including traffic challans as non-operating costs.
- The two outputs must not be collapsed into one ambiguous legacy “breakeven” total. Every presentation surface must identify which result it displays.
- Each source read has an explicit owner and failure state. A failure reason must be carried to the component that depends on that read. Shared prerequisites remain shared and must not be duplicated or silently replaced with estimates.
- Missing, incomplete, stale, unsupported or failed source data must produce an explicit unavailable/incomplete state, not a fabricated or inferred total.
- The detailed arithmetic, source dependencies, units, periods, effective-date behavior, allocation rules, rounding and exclusions are governed by `docs/KFE-CALCULATION-SPECIFICATION.md` and mapped in `docs/CALCULATION-AUTHORITY-MATRIX.md`. Tests must prove those exact contracts before implementation is accepted.

### 6.3 Driver Target

- Achievement uses the actual, complete Full-Cost Breakeven result. A placeholder, inferred expense sum, Operating Breakeven, or partial cost total is not acceptable.
- The target is a fixed monthly surplus above Full-Cost Breakeven. It is not prorated by active days.
- Active days affect classification and averages only.
- Active-day evidence is derived from Work/Shift plus assigned completed rides, using the 04:00 operational-date boundary.
- Missing/incomplete Full-Cost Breakeven, missing active-day evidence, zero active days, source failures, reconciliation mismatches and inconsistent calculation snapshots must be explicit non-success states and covered by regression tests.
- Calculation inputs and the displayed result must come from one consistent as-of snapshot.

### 6.4 Maintenance independence and historical kilometre projection

- Historical interval-to-daily-kilometre projection may feed Full-Cost calculations only through its approved, validated source contract.
- Integrating that projection must preserve Maintenance source/history independence; a projection failure must not corrupt or hide saved Maintenance records.
- Correction, retry, incomplete-interval and unsupported-date cases require regressions.
- Fuel historical maturation/backfill remains deferred until the preceding acceptance sequence is complete; this does not waive current source-read, interval-validation or calculation tests.

## 7. Admin, source inputs and persistence

- Admin forms collect and correct authoritative source facts through the canonical application/repository path.
- Financial source records required by Operating Breakeven, Full-Cost Breakeven and Driver Target remain active and must preserve their relationships and history.
- Every manual source entry that represents a business event or period-bound fact must include an explicit business/effective date. The effective date is distinct from createdAt/updatedAt and must be used for period attribution where the rule requires it.
- Corrections preserve an auditable distinction between the original record, the corrected business value/date and the time the correction was recorded.
- Forms remain mobile-usable, validate required values and dates, preserve user input after recoverable failures, and clearly confirm only committed changes.
- Preserve saved business data and history. Removing an obsolete UI or code path must not silently delete source records needed by current calculations or historical reconstruction.
- Destructive data reset remains an explicit user action with recovery safeguards.

## 8. Authority and future changes

This approved scope supersedes earlier simplified-scope exclusions in older documents and merged PR descriptions. Historical documents and merged PRs remain immutable history, but cannot override this current authority. Any further capability beyond the scope defined here requires explicit user approval.
