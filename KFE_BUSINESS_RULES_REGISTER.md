# KFE Business Rules Register

**Status:** AUTHORITATIVE — SOLE BUSINESS-RULE AUTHORITY
**Purpose:** The single source of truth for KFE business meaning and the Phase 1–3 Business Rules Audit.

This file defines the authoritative business rules. Supporting specifications, freezes, audits, implementation notes, tests, UI, Android code, and provider adapters may implement or evidence these rules but must not create competing business definitions.

A rule is authoritative only when it has a BR ID here. Implementation correctness is established by Phase 1–3 audit evidence; this register does not imply that existing code is already correct.

Eligible locality refresh window: only eligible event snapshots within the latest seven days may be refreshed. Successful locality names are saved permanently in canonical PWA storage; the refresh remains user-initiated.

## Authority rule

**One business fact → one authoritative rule → one canonical implementation path → one canonical persisted outcome → many presentation surfaces.**

If another document disagrees with this register, the other document is stale or this register must be explicitly amended through controlled governance.

## Single Source of Truth — Phase 0 Exit Control

This is the mandatory authority hierarchy for the entire KFE project. It prevents two documents, two implementations, or two roadmaps from defining the same thing.

### 1. Business-rule authority — exactly one

**KFE_BUSINESS_RULES_REGISTER.md is the sole authoritative source for KFE business meaning and business-rule definitions.**

- A business rule is identified by a stable BR ID in this register.
- Supporting specifications, freezes, audits, implementation notes, tests, UI, Android code, and provider adapters may explain, implement, verify, or evidence a BR ID.
- They MUST NOT redefine a business rule independently.
- If supporting material conflicts with this register, the supporting material is stale or the register must be explicitly amended through governance control.
- A new business rule requires an explicit addition/change here before implementation is treated as authoritative.
- docs/KFE-BUSINESS-RULES.md was a competing authority and has been removed after its substantive rules were migrated into this register.

### 2. Implementation authority — exactly one canonical path per business concept

A concept may have multiple technical layers (domain, application, persistence, UI), but it has one canonical business path. UI, Android overlay, notifications, and read models are consumers/adapters, not alternative business implementations.

| Business area | Canonical implementation path | Surface/adapters |
|---|---|---|
| Business/master data | src/application/admin/adminService.js → src/repositories/adminRepository.js | Admin UI, synthetic adapter |
| Calendar/time semantics | src/domain/time/ist.js + consuming domain services | PWA/overlay displays |
| Shift/odometer/end-shift | src/domain/work/shift.js + src/domain/work/endShift.js → src/application/work/workService.js → src/repositories/shiftTripRepository.js | Work UI, overlay |
| Trip lifecycle | src/domain/work/tripLifecycle.js is the lifecycle authority; WorkService orchestrates and ShiftTripRepository persists | Work UI, overlay, notifications |
| Revenue | `shifts.revenue` is a canonical projection of eligible completed-trip fares plus cancellation fees; blank/not-applicable cancellation fees are ₹0. `src/domain/performance/authoritativeRevenue.js` reads the projection and `src/domain/work/revenueReconciliation.js` verifies it against trip details | Work, Timeline, Performance, overlay |
| Fuel | src/domain/work/fuel.js + src/repositories/fuelRepository.js | Work/Admin/Performance |
| Finance/loans | src/domain/finance/loanEngine.js + finance application/read-model adapters | Admin/Performance |
| Break-even/economics | src/domain/performance/authoritativeBreakEven.js + performanceEngineV2.js | Performance/targets |
| Driver Target | src/domain/performance/driverTargetStabilization.js → src/application/performance/driverTargetService.js | Work/Admin/Performance |
| Reporting/read models | Canonical domain/application calculations feed src/repositories/performanceRepository.js and timeline services; read models do not become authorities | Timeline/Performance/Admin |
| Overlay | src/infrastructure/android/kfeOverlay.js + native KfeOverlayService; commands return to the canonical Work/repository path | Android only |
| Notifications | src/infrastructure/android/kfeRideNotificationService.js + native notification bridge; notification events/actions return to canonical business paths | Android notifications |

Important: a repository is not a second business authority merely because it persists data. A domain/application calculation is not a second authority merely because it produces a read-model representation. The authority is the canonical business path identified above.

Audit status: `setTripStage()` was confirmed to accept arbitrary values and has been corrected to use the domain-owned `transitionTripStage()` guard. The Android END→fare pending-action path still requires interruption/replay verification on a real device. This register remains the business-rule authority; tests and implementation changes are evidence only.

### 3. Roadmap authority — exactly one

- KFE_LAUNCH_MASTER_PLAN.md — only document that defines phase sequence, phase entry/exit gates, and launch sequence.
- KFE_LAUNCH_STATUS.md — current phase/state only; it does not create a different roadmap.
- KFE_WORKING_RULES.md — execution/governance/deviation policy only; it does not create a different roadmap.
- KFE_LAUNCH_BACKLOG.md — deferred items only; it does not create a different roadmap.
- Specialized gates/specifications/freezes/audits are supporting documents. They cannot reorder phases or authorize launch independently.
- Historical phase/freeze records are evidence only and must be explicitly marked historical/non-authoritative.

### 4. Evidence authority

Tests and contracts prove or disprove rules; they do not define business meaning.

The canonical grouped contract runner is src/tests/runAllContracts.js. Individual contract files are evidence modules. Duplicate registration of the same suite is prohibited.

### 5. Conflict rule

When two sources disagree:

**Rule register wins for business meaning → canonical implementation path wins for implementation mechanics → master plan wins for sequencing → status wins for current state.**

The disagreement must be corrected/documented; it must never be resolved by silently choosing whichever source is convenient.

## Audit batches

### BR-01 — Business foundation
- Pre-business expenses
- Business start date
- Business-start boundary
- Opening balances / starting values
- Opening vehicle state
- Business configuration
- Vehicle setup
- Driver setup
- Target setup
- Loan setup
- Maintenance setup
- Compliance setup

### BR-02 — Master data
- Vehicle lifecycle and required fields
- Driver lifecycle and required fields
- Driver target lifecycle
- Loan lifecycle
- Maintenance record lifecycle
- Compliance record lifecycle

### BR-03 — Business calendar
- Business date
- Business-day rollover
- Shift belongs to business day
- Historical business dates
- Synthetic business date
- Current-date behavior
- Date/time boundaries

### BR-04 — Driver / shift
- Shift start
- Opening odometer
- Odometer gap
- Personal KM
- Dead KM
- Shift active/inactive
- Shift end
- Closing odometer
- Shift revenue
- Shift expenses
- Shift totals

### BR-05 — Trip lifecycle
- Create pickup
- Start ride
- End ride
- Trip state
- Canonical trip ID preservation
- Trip KM
- Trip duration
- Fare
- Completed-trip revenue
- Cancellation
- Cancellation revenue
- GPS/location
- Duplicate/replay protection
- Revenue authority/provenance

### BR-05.1 — Four event GPS snapshots and locality resolution

Capture a one-shot GPS snapshot for these four ride events:
- Going to pickup: `PICKUP_START`.
- Ride cancellation: `TRIP_CANCELLED`.
- Trip start: `TRIP_START`.
- Trip end: `TRIP_END`.

Rules:
- GPS capture must work offline and must not require continuous tracking.
- Each event requests fresh fixes immediately at approximately three-second intervals, with a maximum window of 30 seconds measured from that event's original timestamp. Accept only a provider fix at or after the event and before the window expires; when accuracy is supplied it must be 75 metres or better. If accuracy is missing, preserve the coordinate as an unverified fix but do not reverse geocode it. A pending event may resume on a later ride event, app open, or explicit GPS-status refresh only while its original window remains open. Once expired, discard it rather than attaching a later location. No idle foreground service or timed retry is allowed.
- Preserve provider capture timestamp (`capturedAt`) separately from ride event timestamp (`eventAt`); do not change established ride timestamp behavior.
- Missing permissions or an unavailable fix must not block the ride action or fabricate coordinates.
- Persist event snapshots independently from ride business facts. Timeline is read-only and must not mutate ride records.
- GPS snapshot capture never starts reverse geocoding. The PWA resolves all four event types only after an explicit Timeline pull-to-refresh, without blocking ride actions. New reverse geocoding is restricted to event timestamps within the latest seven days.
- Save successful locality names permanently in PWA IndexedDB by canonical snapshot ID; do not silently overwrite them. Native Android stores coordinates only.
- Show a saved verified locality when available; otherwise show valid stored coordinates without checking connectivity. Only explicit Timeline pull-to-refresh checks connectivity and attempts locality resolution. No automatic connectivity polling, locality retry loop, or background locality queue.
- Show only provider-verified locality names. Reject missing accuracy, invalid coordinates, distant provider results, and broad-only results. Never guess or fabricate a locality.
- Invalid coordinates or supplied accuracy worse than 75 metres remain `Location unavailable`. Timeline never checks connectivity just to decide what to display.
- A cancellation snapshot is not a drop-off location.

Timeline rule: Do not calculate ride-distance metrics because ride distance is not an authoritative recorded input. Timeline remains read-only and must not invent or backfill business facts.

### BR-06 — Operating expenses
- CNG/fuel
- Fuel quantity
- Fuel price
- Fuel amount
- Fuel consumption
- Fuel cost/km
- Toll
- Parking
- Maintenance
- Other business expenses

### BR-07 — Finance
- Loan principal
- Loan start
- Interest rate
- Tenure
- EMI
- Interest/principal allocation
- Loan payment
- Prepayment
- Outstanding principal
- Finance totals

### BR-08 — Targets / economics
- Driver target
- Target progress
- Target remaining
- Revenue
- Expenses
- Net operating result
- Break-even
- Revenue/km
- Cost/km
- Productivity/profitability metrics

### BR-09 — Reporting / reconciliation
- Daily totals
- Shift totals
- Weekly totals
- Monthly totals
- Timeline aggregation
- Performance aggregation
- Cross-screen reconciliation

### BR-10 — Overlay / notifications contracts
#### Overlay
- Canonical state is shared by PWA and overlay
- Canonical trip ID is preserved
- Shift ID, driver, vehicle, timestamps and financial identity remain canonical
- PWA → canonical → overlay convergence
- Overlay → canonical → PWA convergence
- GO_TO_PICKUP
- START_RIDE
- END_RIDE
- ENTER_FARE
- CANCEL_RIDE
- Idempotency / replay protection
- No duplicate business records or financial outcomes
- Cancellation only in pickup state
- Completed trip fare attaches to the same completed trip

#### Notifications
- Canonical event determines notification eligibility
- Notifications ON permits KFE ride/action notifications
- Notifications OFF suppresses KFE ride/action notifications
- Foreground-service notification remains independent
- One canonical event produces one intended notification event
- PWA and overlay do not independently duplicate notifications

## Rule-chain test model

For each rule, Phase 1 must establish, where applicable:

**RAW INPUT → INPUT CHANNEL / SYSTEM CAPTURE → CANONICAL STORAGE → CALCULATION → DERIVED VALUE → DISPLAY → CROSS-SURFACE RECONCILIATION**

Derived values do not require a second user input channel unless the business rule explicitly defines one.

## Status convention

Each rule will eventually have:
- Rule ID
- Exact business definition
- Source/evidence
- Required input
- Storage field/entity
- Formula/derivation
- UI/input channel
- PWA behavior
- Overlay behavior
- Notification behavior
- Tests/contracts
- Audit result
- Defect ID(s)
- Verification evidence

## Authoritative business definitions

The substantive rules formerly held in the competing docs/KFE-BUSINESS-RULES.md have been migrated into this register. That file has been removed. The following definitions are now authoritative here.

- KFE business meaning is defined here.
- Admin manages authoritative inputs; KFE calculates derived values.
- A historical document, implementation, provider, UI, or test does not override this document.
- A proposed change that conflicts with an accepted/frozen rule requires `🔴 DESIGN DRIFT / CONFLICT WARNING` before implementation.
- Nothing becomes frozen merely because it is documented; explicit approval is required for new major decisions.

## BR-01 — Business Foundation — Complete Authoritative Specification

**Status: AUTHORITATIVE — approved business meaning for BR-01.**

This section is the complete operational definition of the Business Foundation rules. Where an older/general statement in this register is less specific, this BR-01 specification controls.

### BR-01.1 — Source of business facts

- Admin enters authoritative business/master facts through the defined Admin input paths.
- Driver enters authoritative operational facts through the defined Driver input paths.
- KFE calculates derived values from those authoritative facts.
- A derived value must not become a second user-entered source of truth.
- One business fact has one authoritative source and one canonical calculation path.

### BR-01.2 — Business Start Date

- **Business Start Date is an independent authoritative Admin-entered date.**
- It is **not derived from vehicle acquisition date**.
- Vehicle acquisition date remains the vehicle's own historical fact.
- Historical records retain their own actual/effective/origin dates.
- A record or obligation whose relevant origin/effective date is before Business Start Date receives the applicable pre-business treatment.
- Payment date does not change the original obligation's pre-business classification.

**Classification:**

- origin/effective date before Business Start Date → pre-business treatment where applicable.
- origin/effective date on/after Business Start Date → normal business-period treatment.

**Example:** A loan obligation originating before 1 May remains a pre-business recovery obligation even if its payment is made on 10 May. The 10 May payment remains an actual cash-flow event.

### BR-01.3 — Opening vehicle state

- Admin-entered **Opening Odometer (km)** is authoritative.
- The opening odometer represents the vehicle's opening business state.
- Vehicle acquisition date must not substitute for Business Start Date or opening odometer.
- Historical maintenance burden is derived from the opening business-day odometer; no separate historical-maintenance-amount input is required.

### BR-01.4 — Historical maintenance / repairs

Historical maintenance and repairs are one pre-business maintenance category.

**Authoritative inputs:**
- Opening business-day vehicle odometer.
- Historical maintenance rate configured by Admin.

**Frozen historical maintenance rate:** **₹0.40/km**.

**Formula:**

Historical maintenance burden = Opening business-day odometer (km) × ₹0.40/km

**Recovery period:** **12 months**.

**Recovery start:** **Business Start Date**.

**Recovery timing:** date-to-date, **mid-month to mid-month**. No calendar-month proration is introduced merely because Business Start Date falls during a calendar month.

**Example:** If Business Start Date is 15 May 2026, the 12 recovery periods run from 15 May→14 June, 15 June→14 July, and so on, with the final period ending 14 May 2027.

**Recovery-period amount:**

Historical maintenance burden ÷ 12

Example for 65,000 km:

65,000 × ₹0.40 = ₹26,000 total historical burden

₹26,000 ÷ 12 = ₹2,166.67 per recovery period

**Explicit exclusions:**
- Vehicle purchase/acquisition value is excluded from historical maintenance recovery.
- No separate manual historical-maintenance amount is entered.

### BR-01.5 — Current/predictive maintenance provision

Historical maintenance recovery and current/predictive maintenance provision are separate concepts.

**Frozen predictive maintenance provision rate:** **₹1.60/km**.

**Formula:**

Maintenance provision = applicable vehicle KM × ₹1.60/km

Actual maintenance invoices remain actual costs and are not replaced by the provision.

### BR-01.6 — Pre-business loan obligation

- Loan balance and unpaid/pre-activation EMI belong to the same **pre-business loan obligation category**.
- Classification is based on the obligation's origin, not the date of payment.
- A qualifying pre-business loan burden is recovered over **12 months from Business Start Date**.
- Recovery is date-to-date, mid-month to mid-month, using the same 12-month boundary rule defined in BR-01.4.
- Actual payments remain actual cash-flow events and must not be double-counted as a second current-period cost merely because the underlying obligation is being recovered.

**Recovery formula:**

Qualifying pre-business loan burden ÷ 12

The qualifying amount must come from the authoritative loan facts; KFE must not invent unsupported amounts.

### BR-01.7 — Opening balances / starting values

- Opening financial/business values are based on the authoritative Admin-entered facts and records already defined for the relevant business concept.
- KFE must not create a parallel generic opening-balance source where an authoritative underlying record already represents the fact.
- Each opening value/record retains its own effective/origin date.
- Where that date is before Business Start Date, the applicable pre-business recovery rule applies.
- Vehicle purchase/acquisition value is not included in historical maintenance recovery.

### BR-01.8 — Pre-business cost scope

For the current authoritative rule, the supported pre-business recovery categories are:

1. **Historical maintenance / repairs** — derived using the opening business-day odometer × ₹0.40/km.
2. **Loan balance / unpaid EMI** — based on the authoritative pre-business loan obligation.

No additional setup-cost category is currently assumed or calculated.

The architecture may support a future category only after an explicit business rule and authoritative input are approved.

### BR-01.9 — Recovery accounting treatment

- Pre-business recovery is a derived recovery burden; it is not an invented historical cash transaction.
- Recovery starts on Business Start Date and runs for exactly **12 months date-to-date**.
- A qualifying recovery amount is divided into **12 equal recovery periods**.
- Actual payments remain actual payments and retain their actual payment dates.
- A pre-business recovery must not be double-counted as an ordinary current-period actual operating expense.

### BR-01.10 — Actuals versus provisions/recovery

- **Actuals** drive actual performance: actual revenue, fuel, toll, parking, maintenance and actual financing cash payments.
- **Provisions/recovery** drive planning/recovery: predictive maintenance provision and pre-business recovery.
- A calculated provision or recovery amount is not an actual expense/payment unless an actual transaction is separately recorded.

### BR-01.11 — Unsupported categories

- KFE must not invent an amount for an unsupported business-cost category.
- A new category becomes authoritative only after its input, calculation, timing and treatment are explicitly approved and added to this register.

### BR-01.12 — Business-foundation calculation authority

**Admin/Driver enter facts → KFE calculates derived values → canonical persistence/read models expose the result → all PWA/overlay/reporting surfaces consume the same result.**

No parallel business calculation may contradict this rule set.

## 2. Product boundary\n\nThe current approved scope includes Operating Breakeven, Full-Cost Breakeven and Driver Target. Any older simplified-scope statement excluding these financial capabilities is superseded by the user's explicit approval on 2026-12-11.

- KFE is a single-vehicle ERP.
- Authoritative business records remain persisted and reconstructable.
- Derived values must not become competing sources of truth.
- Historical data remains intact through vehicle lifecycle changes.

## 3. Days, shifts and vehicle movement

- A shift has authoritative start and end odometer readings.
- Total Vehicle KM = End Odometer − Start Odometer.
- Shift movement is authoritative for total vehicle movement.
- Individual business-trip KM may come from validated trip/GPS data.
- Business KM and dead/personal KM must reconcile with authoritative vehicle movement.
- Driver must not manually override authoritative trip KM merely to make totals reconcile.
- Personal use is not business revenue and is excluded from business operating calculations.

## 4. Ride capture

- Ride screenshots may come from multiple operator apps/layouts.
- Multimodal extraction is provider-independent.
- OCR/AI provider choice is replaceable and must not own KFE business meaning.
- Current flow: screenshot → extraction → KFE validation → notification review/confirmation → save.
- Future auto-save may be added without changing the authoritative record model.
- Extractable ride facts include pickup, drop, fare, duration, ride timings, cancellation state and ride KM.
- Only validated completed trip records contribute to completed-trip revenue.

## 5. Revenue

- `Shift.revenue` is derived from eligible saved fares on completed trips plus cancellation fees; it is recomputed from canonical Trips at shift completion.
- Completed-trip fares and cancellation fees are the source facts for the Shift revenue projection; no separately entered shift total overrides them.
- Cancellation fees contribute to Shift revenue but remain cancellation outcomes, not completed-ride fares. Blank/not-applicable cancellation fees contribute ₹0.
- Revenue is actual recorded business revenue, not a target or provision.

## 6. Expenses

KFE distinguishes actual costs from planning provisions.

### Actual operating costs

- Fuel actually recorded.
- Toll actually recorded.
- Parking actually recorded.
- Actual maintenance/invoice amounts actually recorded.

### Planning/provision amounts

- Maintenance provision.
- Compliance/renewal provision.
- EMI/scheduled obligation information.
- Other provisions only when an authoritative input/rule exists.

A provision is not an actual expense merely because KFE calculates it.

## 7. Maintenance

- Actual maintenance is recorded separately from maintenance provision.
- Each maintenance item has exactly one planning dimension: KM or TIME.
- Historical/pre-KFE maintenance burden is supported as a derived pre-business recovery burden.
- Frozen historical/pre-KFE allowance: **₹0.40/km**.
- Frozen KFE predictive maintenance provision: **₹1.60/km**.
- Historical maintenance/repairs and predictive maintenance provision remain separate; actual maintenance remains separate.
- Maintenance provision can include the applicable personal-KM maintenance burden.
- Actual invoices reduce the relevant maintenance provision bucket.

## 8. Fuel

- Fuel logs capture authoritative refuelling facts.
- Fuel quantity may be calculated from amount and price/kg.
- Full-tank-to-full-tank efficiency is supported.
- Fuel cost/km uses full-tank intervals; the first full-tank fill establishes the baseline and rolling observations may be averaged.
- Actual fuel cost is used for actual performance.
- Fuel is not simultaneously treated as an unpaid future provision.

## 9. Loan and financing

- Loan uses reducing-balance amortization.
- Interest is calculated using actual days / 365.
- Each scheduled payment is separated into principal and interest.
- Principal reduces outstanding debt.
- Interest is a financing cost.
- Actual loan payments are cash outflows.
- Prepayment is allowed and has zero prepayment penalty.
- Prepayment reduces principal; EMI remains unchanged and tenure reduces.
- Full amortization/payment history is retained.
- Scheduled EMI is planning/informational; it is not deducted from actual performance merely because it is scheduled.
- No loan amount may be deducted twice.

## 10. Compliance

- Applicable compliance includes insurance, PUC, permits and other configured requirements.
- Expiry and reminders are supported.
- Compliance is calendar/validity based.
- Compliance provision is a planning amount, not an actual expense until the actual payment is recorded.

## 11. Provision buckets

The primary provision buckets are:

1. EMI
2. Maintenance
3. Compliance

Rules:

- Required provisions accumulate continuously according to their applicable rules.
- Actual payment reduces the relevant bucket.
- Positive balance means provision available.
- Zero means exactly covered.
- Negative means shortfall/recovery required.
- KFE does not create a separate “additional requirement” ledger.

## 12. Pre-activation / pre-business recovery

Pre-business burdens are historical recovery obligations rather than invented current-period actual expenses.

Supported categories include:

- Historical maintenance burden.
- Unpaid/pre-activation EMI or loan burden.
- Historical maintenance / repairs.
- Loan balance / unpaid EMI.

Recovery rules:

- Historical maintenance recovery is derived from opening business-day odometer × **₹0.40/km**.
- Qualifying pre-business loan burden is derived from authoritative loan facts.
- Both use the frozen **12-month** recovery period beginning on the **Business Start Date**.
- Recovery is **date-to-date (mid-month to mid-month)**, not calendar-month based.
- Vehicle purchase/acquisition value is explicitly excluded from historical maintenance recovery.
- No additional setup-cost category is assumed unless separately approved and added as an authoritative rule.
- Compliance follows its actual calendar/validity period.
- Pre-business recovery remains a Full-Cost input where applicable, but it does not create a rolling target adjustment or change the fixed monthly Driver Target rule in BR-15.
- Pre-business recovery must not be double-counted as an ordinary current-period actual cost.

## 13. Profitability model

KFE uses five conceptual layers:

1. Revenue
2. Operating Cost
3. Operating Profit
4. Provision Planning
5. Financing / Cash Position

Actual performance is driven by actuals.

- Operating Profit = Revenue − actual operating costs.
- Available Cash = Operating Profit − actual financing cash outflows recorded for the period.
- Provisions remain visible for planning and are not deducted from actual performance or Available Cash unless/until an actual payment occurs.
- Available Cash is a cash-surplus metric, not an accounting-profit label.
- Actual break-even, actual profit/loss, profit/km and profit/hour remain available for reporting.
- Daily, shift, monthly and yearly reporting must not hide actual results behind rolling metrics.

## 14. Operating Breakeven and Full-Cost Breakeven

Both outputs use the approved frozen cost model and the same authoritative vehicle-movement basis. They are distinct outputs and must be separately named in every read model and presentation surface.

### Shared operating basis

- EMI amortized per calendar day where included by the approved full-cost basis.
- Compliance amortized per calendar day where included by the approved full-cost basis.
- Fixed obligations apply every calendar day, including off/non-working days.
- Vehicle KM × actual fuel cost/km.
- Vehicle KM × predictive maintenance provision/km.
- Vehicle KM for the shift = End Odometer − Start Odometer.
- The model uses total authoritative vehicle movement, not business-trip KM alone.

### Operating Breakeven

Operating Breakeven covers the approved operating cost categories for the selected reporting basis. It excludes traffic challans and any other category explicitly classified as non-operating. It uses fuel, maintenance and applicable operating toll/parking treatment according to BR-11 and the calculation specification.

### Full-Cost Breakeven

Full-Cost Breakeven covers the complete approved cost basis. It includes all Operating Breakeven components and the approved non-operating full-cost categories, including traffic challans. It also includes the approved EMI, compliance and pre-business recovery components where their source facts and effective periods qualify.

### Source isolation and completeness

- Each independent Full-Cost source read must retain its own success/failure result and reason.
- Shared prerequisites remain shared and must not be fetched or normalized through duplicate paths.
- A failed source affects only the calculation component(s) that depend on it.
- A missing/incomplete source is not silently treated as zero and must not be replaced by an inferred/placeholder total.
- Full-Cost is AUTHORITATIVE only when all required source categories and shared prerequisites are complete for the same as-of snapshot.
- The two results must never be collapsed into one ambiguous legacy breakeven value.

## 15. Driver target

- Admin enters a fixed monthly surplus/profit amount for a specific month; the effective record remains applicable for that month unless corrected through the canonical Admin path.
- The authoritative monthly Driver Target is **Full-Cost Breakeven + the fixed Admin-entered monthly surplus**.
- Driver Target achievement uses the actual, complete Full-Cost Breakeven result. Operating Breakeven, a placeholder, an inferred expense sum or a partial Full-Cost result is not an acceptable substitute.
- The monthly target is not prorated by active days, working days, days elapsed or remaining days.
- Active days affect classification and averages only. Where a daily average is shown, calculate it from the fixed monthly target and the qualifying active-day count; this does not change the monthly target.
- A qualifying active day requires Work/Shift evidence plus at least one assigned completed ride on that operational date.
- Operational date changes at **04:00 IST**. Events before 04:00 belong to the previous operational date.
- Missing/incomplete Full-Cost Breakeven, missing active-day evidence, zero active days, source failures, reconciliation mismatches and inconsistent calculation snapshots must be explicit non-success/unavailable states.
- The monthly target is available before the first ride when authoritative Full-Cost Breakeven and the effective Admin target are available; achievement classification still requires active-day evidence.
- Historical actual/provisional profit and historical recovery remain visible in financial reporting but do not create an additional rolling target adjustment.
- Operating-KM forecasts are diagnostic only and must not multiply or otherwise alter the monthly financial target.

## 16. Calculation confidence and history

- Current calculations update when authoritative underlying data changes.
- Important report calculations retain auditable snapshots/history where required.
- Changes remain traceable.
- KFE indicates when a result depends on complete authoritative data versus missing/estimated inputs.

## 17. Unsupported costs

- KFE must not invent an amount for an unsupported business-cost category.
- A future cost enters the financial model only after an authoritative input and business rule are defined.

## 18. Money and data integrity

- Monetary boundaries use safe integer paise.
- Authoritative records are persisted.
- Derived values are reconstructable from authoritative records.
- Soft deletion preserves historical integrity where applicable.

## 19. Provider independence

Business rules must remain independent of:

- OCR/AI provider
- Backup provider
- Cloud provider
- Sync provider
- Native/Capacitor implementation
- External service

Providers are replaceable infrastructure adapters.

## 20. Effective dates, active days and driver-facing presentation

- Applicable manual source entries must include an explicit business/effective date. The effective date is distinct from createdAt/updatedAt and governs reporting-period attribution where the source rule requires it.
- Corrections preserve the original source/audit history and record the corrected business value/effective date separately from the correction timestamp.
- Active-day evidence is derived from Work/Shift plus assigned completed rides, using the 04:00 IST operational-date boundary.
- Driver-facing screens show only relevant human-readable information: meaningful labels, dates, amounts, units, periods and concise actionable explanations. Do not expose internal IDs, database/store names, developer comments, debug text, test labels or implementation terminology to drivers.
- Operating Breakeven and Full-Cost Breakeven must be separately named; incomplete or failed results must be explained in plain language and never presented as complete.

## 21. Governing rule

> **Admin manages inputs; KFE calculates everything else.**

> **One business fact → one authoritative source.**

> **Actuals drive actual performance; provisions drive planning.**


## BR-10A — Provision Buckets May Be Negative — FROZEN AUTHORITATIVE RULE

**Status: FROZEN / AUTHORITATIVE — approved 07 10 2026.**

Provision buckets are allowed to become negative.

- Required provisions accumulate continuously according to their applicable rules.
- Actual payment reduces the relevant provision bucket.
- **No zero-floor/clamping is applied.**
- Positive balance = provision available.
- Zero = exactly covered.
- **Negative balance = shortfall/recovery required.**
- A negative bucket is a valid authoritative derived state and must remain visible/reconstructable across Performance, Timeline, Finance and other read-model surfaces.
- KFE must not replace a negative bucket with zero, hide it, or create a separate “additional requirement” ledger.

This rule explicitly controls overpayment/under-provision cases: if actual payments exceed provision accrued, the resulting negative balance is authoritative.

## BR-11 — Toll / Parking Revenue Treatment and Monthly Toll Ledger — FROZEN AUTHORITATIVE RULE

**Status: FROZEN / AUTHORITATIVE — approved 25 09 2026.**

This rule is the sole authoritative definition of how toll and parking interact with customer-paid fare, financial revenue, operating profit, and the monthly toll ledger.

### BR-11.1 — Customer-paid total and treatment

- The canonical Shift revenue projection is the customer-paid total for the shift: eligible completed-trip fares plus cancellation fees; blank/not-applicable cancellation fees are ₹0.
- Fare entry does not gate the next trip or shift closure. Only eligible saved completed-trip fares contribute; explicitly skipped fare detail contributes no fare, and blank/not-applicable cancellation fees contribute ₹0.
- When toll/parking treatment is **INCLUDED**, the entered fare/revenue amount is the total paid by the customer, including the entered toll/parking amount.
- When toll/parking treatment is **EXCLUDED**, the entered fare/revenue amount excludes the toll/parking amount that the driver/business paid separately.
- Toll and parking remain actual expense records in either treatment.

### BR-11.2 — Financial revenue formula

For financial reporting, the customer-paid total is converted to revenue attributable to the business as follows:

**INCLUDED:** Financial Revenue = Customer-paid Total − Included Toll − Included Parking.

**EXCLUDED:** Financial Revenue = Customer-paid Total.

Included toll/parking are pass-through amounts already removed from financial revenue and therefore MUST NOT be deducted a second time as operating expenses in the profit calculation.

Excluded toll/parking remain actual operating expenses and MUST be deducted from financial revenue in operating-profit calculation.

Therefore, for a shift:

**Operating Profit = Financial Revenue − non-pass-through actual operating costs − EXCLUDED Toll − EXCLUDED Parking.**

The same treatment must be preserved across daily, monthly, historical, Timeline, Performance, and cross-surface calculations.

### BR-11.3 — Toll / parking actual-expense record

Whenever toll or parking is entered:

- retain an individual actual expense record;
- retain its amount;
- retain its date/time;
- retain shift/trip association where applicable;
- retain the Included/Excluded treatment needed to calculate financial revenue and profit without double counting.

No entered actual toll/parking amount may disappear merely because it is Included in fare.

### BR-11.4 — Monthly toll ledger

KFE MUST provide a separate monthly toll ledger containing only the required toll-ledger facts:

- individual toll record;
- date/time;
- shift/trip association where applicable;
- amount;
- actual expense amount;
- monthly aggregation;
- historical/month-boundary behavior;
- no double counting.

The monthly ledger is an expense ledger, not a second revenue authority.

### BR-11.5 — Authority and reconciliation

- `shifts.revenue` is derived from eligible completed-trip fares plus cancellation fees and is persisted as the canonical customer-paid shift total.
- The canonical financial calculation derives Financial Revenue from that projected total and the shift's toll/parking treatment.
- Reconciliation verifies that the stored Shift projection matches eligible trip fares and cancellation fees; it is not a second revenue authority.
- Missing optional fare detail marked as skipped contributes no completed-trip fare; blank/not-applicable cancellation fees contribute ₹0.
- Cancellation remains a distinct lifecycle: cancellation fees contribute to Shift revenue but are not classified as completed-trip fare.
- Included toll/parking MUST NOT be double-counted.
- Excluded toll/parking MUST remain actual expenses and MUST be counted once.

### BR-11.6 — Frozen examples

- Customer-paid total ₹500, Included toll ₹50, no parking → Financial Revenue ₹450.
- Customer-paid total ₹500, Excluded toll ₹50, no parking → Financial Revenue ₹500 and ₹50 actual toll expense.
- Included toll ₹50 must not be subtracted again from operating costs after it has already been removed from Financial Revenue.
- Excluded toll ₹50 is subtracted once as an actual expense.

This rule is frozen. Any change to its meaning requires an explicit governed amendment to this register before implementation.

### BR-11.7 — Separate toll and parking treatment

Toll and parking are treated independently. Each recorded actual expense must retain its category, amount, canonical source identity, and Included/Excluded treatment.

Shift-level capture records only additional actual expenses not already recorded at trip level. Existing trip-level amounts may be displayed as read-only totals and must not be recorded again.

A shared treatment value must not represent toll and parking when their treatments differ. Legacy aggregate Shift fields remain readable but must not cause duplicate expense records or double counting.

BR-11 financial-revenue and operating-profit formulas remain authoritative.


## Authority map — business rules and calculations\n\nArithmetic and source dependencies are specified in `docs/KFE-CALCULATION-SPECIFICATION.md`; `docs/CALCULATION-AUTHORITY-MATRIX.md` is a supporting source/owner map and evidence register. Neither may redefine business meaning.

The repository intentionally has two complementary canonical human-readable authorities:

1. **Business meaning / business rules:** `KFE_BUSINESS_RULES_REGISTER.md` — sole authority for what KFE means and which business rule applies.
2. **Arithmetic / calculation specification:** `docs/KFE-CALCULATION-SPECIFICATION.md` — sole authority for formulas, calculation inputs, units, time basis, dependencies and calculation ownership, subordinate to the business meaning in this register.

These are not competing authorities: the register defines the rule; the calculation specification defines the arithmetic implementation of that rule. Supporting audits, freezes and implementation-boundary documents are evidence/support only.

### Superseded calculation authority

`docs/CURRENT-BUSINESS-CALCULATION-AUTHORITY.md` has been retired because its “active calculation map” duplicated and, in places, conflicted with the canonical calculation specification. Its valid material is retained in the canonical register/specification; it must not be recreated as a parallel authority.

### Supporting documents that are not business-rule authorities

- `docs/CALCULATION-AUTHORITY-MATRIX.md` — audit/evidence matrix.
- `docs/KFE-FINANCE-FREEZE-2026-09-17.md` — frozen finance implementation supplement; business meaning remains in the register and arithmetic authority remains in the calculation specification.
- Driver-target audit/boundary documents — audit/implementation evidence; they do not replace BR IDs or the canonical calculation specification.
- `KFE_BUSINESS_RULES_AUDIT.md`, `KFE_BUSINESS_RULES_REAUDIT_PHASE3.md`, and `KFE_BUSINESS_RULE_DEFECTS.md` — audit/history/defect evidence, not rule authorities.


Timeline locality behavior: No automatic connectivity polling, locality retry loop, background locality refresh or implicit provider lookup is permitted. Locality resolution remains a deliberate user-initiated refresh for eligible event snapshots within the latest seven days.
