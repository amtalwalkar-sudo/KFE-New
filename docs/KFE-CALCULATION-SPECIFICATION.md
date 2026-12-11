# KFE Calculation Specification

**Status:** AUTHORITATIVE
**Purpose:** Single human-readable authority for KFE formulas, calculation inputs, units, time basis, and calculation dependencies.

The business meaning of each calculation is governed by `KFE_BUSINESS_RULES_REGISTER.md`. This document defines the arithmetic and data authority. The machine-readable registry in `spec/calculations/index.json` remains a code-facing index and must not contain conflicting formulas.

## 1. Calculation authority

- Calculations belong to the domain/calculation layer.
- UI, presentation, providers and persistence adapters do not independently calculate business values.
- Every changed financial formula requires a deterministic regression vector before deployment.
- Derived values must be reproducible from authoritative persisted inputs.
- Unsupported inputs must not be invented.

## 2. Core movement calculations

### Total Vehicle KM

`vehicleKm = endOdometer - startOdometer`

Authority: shift start/end odometer.

### Business KM

`businessKm = sum(validated completed trip KM)`

Authority: validated trip records.

### Dead / non-business KM

`deadKm = vehicleKm - businessKm`

The result must reconcile with authoritative vehicle movement. A negative result is a data-integrity exception, not an opportunity to silently change source values.

## 3. Revenue

### Canonical customer-paid Shift revenue

`shift.revenue = sum(eligible completed-trip fares) + sum(cancellation fees)`

`Shift.revenue` is a canonical projection derived from eligible saved fares on completed Trips plus cancellation fees on cancelled Trips. It is not an independently entered shift total and must be recomputed from canonical Trip records at shift completion.

Rules:
- Only live, eligible Trips contribute; soft-deleted Trips do not contribute.
- Only completed Trips with saved fare details contribute completed-trip fare.
- A completed Trip explicitly marked as having skipped fare details contributes ₹0.
- Cancellation fees remain cancellation outcomes, not completed-ride fares.
- A blank, null, or not-applicable cancellation fee contributes ₹0. If the canonical cancellation-fee field is present but blank, an earlier pre-cancellation fare must not be reused as the fee.
- Reconciliation verifies the Shift projection against its eligible canonical Trip facts; it does not create a competing revenue authority.

### Financial Revenue and reporting-period aggregation

The canonical `shift.revenue` projection represents the customer-paid total. Financial Revenue is derived from that total using the independently recorded toll/parking treatment:

- **INCLUDED:** `financialRevenue = shift.revenue - includedToll - includedParking`.
- **EXCLUDED:** customer-paid total remains Financial Revenue; excluded toll/parking remain actual operating expenses and are counted once in operating profit.
- Included toll/parking must not be deducted a second time as operating expenses after being removed from Financial Revenue.
- Reporting-period Financial Revenue is aggregated from eligible completed shifts using this treatment. Do not reinterpret `shift.revenue` itself as a manually entered shift-end total.

The domain calculation and BR-11 in `KFE_BUSINESS_RULES_REGISTER.md` remain authoritative for financial treatment.

## 4. Actual operating cost

`operatingCost = fuel + excludedToll + excludedParking + actualMaintenance`

Only actual operating costs not already removed from Financial Revenue are deducted here. Toll and parking records remain recorded regardless of treatment, but INCLUDED toll/parking are pass-through amounts already subtracted from Financial Revenue and MUST NOT be deducted again as operating costs. EXCLUDED toll/parking remain actual operating expenses and are counted once.

### Fuel actual

`fuelCost = sum(recorded fuel cost)`

### Toll actual

`tollCost = sum(shift toll amounts)`

### Parking actual

`parkingCost = sum(shift parking amounts)`

### Maintenance actual

`actualMaintenance = sum(actual maintenance invoice/cost amounts applicable to the period)`

Actual maintenance remains separate from maintenance provision.

## 5. Operating profit

`operatingProfit = financialRevenue - operatingCost`

Here, `financialRevenue` is derived from the canonical customer-paid `Shift.revenue` projection under BR-11: subtract INCLUDED toll/parking; do not subtract EXCLUDED toll/parking from revenue, because those remain in operating costs. This is the actual operating-performance result before scheduled financing and planning provisions.

Provisions are not deducted here. Performance's separate frozen headline Actual P/L may subtract the full scheduled EMI for the selected period; that management view must remain explicitly distinguished from Operating Profit and Available Cash.

## 6. Financing and Available Cash

### Actual financing outflow

`actualFinancingOutflow = actualLoanPayments + actualAppliedPrepayments`

Loan payment inclusion:
- status other than Reversed is eligible for actual payment totals.
- applied prepayments are included when actually applied.

### Available Cash

`availableCash = operatingProfit - actualFinancingOutflow`

Available Cash is a cash-surplus measure.

It does not subtract scheduled but unpaid EMI, future compliance, future maintenance provision, or other planning provisions.

## 7. Provision planning

`provisionPlanning = maintenanceProvision + renewalProvision + otherProvision`

Provision planning is informational/planning data and does not reduce actual Operating Profit or Available Cash until an actual payment occurs.

`otherProvision` remains zero/unmodeled until an authoritative rule and input exist.

## 8. Fuel cost per KM

Fuel efficiency/cost calculation uses full-tank intervals only.

Rules:

1. The first full-tank fill establishes the baseline.
2. A full-tank interval provides the observed KM and fuel quantity.
3. Cost/km is derived from actual interval cost divided by interval KM.
4. Latest rolling observations may be averaged according to the configured rolling policy.
5. Partial fills do not independently establish a full-tank efficiency interval.

The domain fuel calculation remains the authority.

## 9. Maintenance provision

Maintenance provision and actual invoice are separate.

Each maintenance planning item uses exactly one dimension:

- KM-based, or
- TIME-based.

For the currently agreed break-even planning model:

`maintenanceProvisionForBreakEven = vehicleKm × maintenanceProvisionPerKm`

The frozen maintenance baseline distinguishes historical/pre-KFE allowance and KFE predictive maintenance. Exact category rates must come from authoritative configuration rather than being invented in code.

## 10. Loan amortization

For each scheduled payment period:

`interest = outstandingPrincipal × annualRate × actualDays / 365`

`principal = scheduledPayment - interest`

`endingPrincipal = openingPrincipal - principal`

Prepayment:

`prepaymentCharge = 0`

`endingPrincipalAfterPrepayment = endingPrincipal - appliedPrepayment`

Rules:

- Reducing-balance loan.
- Actual days/365 interest basis.
- Principal and interest are separately represented.
- Prepayment reduces principal.
- EMI remains unchanged; tenure reduces.
- Scheduled obligation is informational for planning.
- Actual payment is a cash outflow.
- No financing component is deducted twice.

## 11. Compliance provision

Compliance is calendar/validity based.

For a compliance item with cost `C` and validity period `V`:

`dailyComplianceProvision = C / applicableCalendarDays(V)`

For a reporting interval, the applicable provision is based on the overlap between the item's validity period and the reporting period, subject to the authoritative validity dates.

Actual compliance payment remains an actual cash/expense record and is not duplicated by the provision.

## 12. Fixed break-even cost

The fixed-cost model uses calendar days.

### Daily EMI cost

`dailyEMICost = applicableScheduledEMI / applicableCalendarDays`

The exact amortization period follows the active loan schedule and calendar basis.

### Daily compliance cost

`dailyComplianceCost = applicableComplianceCost / applicableCalendarDays`

### Daily fixed cost

`dailyFixedCost = dailyEMICost + dailyComplianceCost`

Fixed costs apply on every calendar day, including off/non-working days.

## 13. Dynamic break-even cost

### Fuel component

`fuelDynamicCost = vehicleKm × actualFuelCostPerKm`

### Maintenance component

`maintenanceDynamicCost = vehicleKm × maintenanceProvisionPerKm`

### Dynamic cost

`dynamicCost = fuelDynamicCost + maintenanceDynamicCost`

## 14. Operating Breakeven and Full-Cost Breakeven

### Shared vehicle movement and operating basis

`vehicleKm = endOdometer - startOdometer`

- Vehicle KM, not business-trip KM alone, drives the dynamic cost calculation.
- Working hours are not an independent break-even cost dimension unless a future explicit business rule adds one.
- Fixed obligations apply across calendar days, including off/non-working days.
- Dynamic costs include vehicle KM × applicable fuel cost/km and vehicle KM × applicable maintenance provision/km.
- Toll/parking follow the independent INCLUDED/EXCLUDED treatment in BR-11; do not double count pass-through amounts.

### Operating Breakeven

Operating Breakeven is the approved operating-cost coverage requirement for the selected period. It includes applicable fuel, maintenance and operating toll/parking treatment. **Traffic challans are excluded.** It does not silently absorb non-operating categories.

### Full-Cost Breakeven

Full-Cost Breakeven is the complete approved cost coverage requirement. It includes all Operating Breakeven dependencies plus the approved non-operating categories, including traffic challans, and the applicable EMI, compliance and pre-business recovery components under their authoritative effective-date rules.

### Source isolation and result status

- Each independent source read returns a distinct result/status/reason.
- Common prerequisites are read/normalized once and shared.
- A source failure is carried to the component that depends on that read; unrelated components remain independently evaluable.
- Missing required data is incomplete/unavailable, not zero and not an inferred estimate.
- Full-Cost is authoritative only when every required source component and shared prerequisite is complete in one consistent as-of snapshot.
- Operating Breakeven and Full-Cost Breakeven are separate named outputs; no ambiguous legacy total may substitute for either.

## 15. Driver Target

`monthlyDriverTarget = fullCostBreakeven + fixedMonthlySurplus`

- The Full-Cost input must be the actual complete authoritative Full-Cost Breakeven result.
- The monthly surplus is fixed for the month.
- Active days do not prorate, reduce or otherwise change the monthly target.
- Active days influence classification and averages only. If a daily average is presented, derive it using the qualifying active-day count while retaining the fixed monthly target.
- A qualifying active day requires Work/Shift evidence plus assigned completed rides on that operational date.
- The operational-date boundary is 04:00 IST; events before 04:00 belong to the previous operational date.
- Missing/incomplete Full-Cost, missing active-day evidence, zero active days, source failures, reconciliation mismatches and inconsistent snapshots must produce explicit non-success states.
- No rolling recovery adjustment, arbitrary smoothing window, daily target proration or placeholder/inferred cost total may override this formula.
- A monthly target can be known before the first ride when Full-Cost and the effective Admin surplus are authoritative; achievement classification still requires active-day evidence.


## 16. Pre-activation recovery calculations

The frozen business rule establishes the recovery categories and periods:

- historical maintenance burden
- unpaid/pre-activation EMI or loan burden
- pre-activation repairs/maintenance
- accepted initial used-vehicle/setup/business costs
- ordinary applicable costs: 12-month recovery
- compliance: actual calendar/validity treatment

For ordinary eligible recovery amount `R`:

`recoveryRate = R / 12 months`

The Full-Cost calculation consumes this burden according to its approved recovery period. It must not be added a second time as an ordinary actual operating expense.

Where a category has a more specific frozen treatment, that specific treatment takes precedence over the generic 12-month rule.

## 17. Active-day classification and averages

- Active days are derived from Work/Shift plus assigned completed rides.
- Operational date changes at 04:00 IST; events before 04:00 belong to the previous operational date.
- Active days affect classification and averages only. They do not prorate, reduce or otherwise alter the fixed monthly Driver Target.
- If an average daily target is displayed, it may be calculated from the fixed monthly target and qualifying active-day count. With zero active days, the average is unavailable; the monthly target itself remains unchanged.
- Missing active-day evidence is an explicit unavailable state and cannot be treated as zero activity for a successful achievement classification.

## 18. Provision bucket balance

For each provision bucket:

`bucketBalance = accumulatedRequiredProvision - actualAppliedPayment`

Interpretation:

- `> 0` = provision available/required balance remains.
- `= 0` = exactly covered.
- `< 0` = shortfall/recovery required.

No separate additional-requirement ledger is created.

## 19. Profitability metrics

### Profit per KM

`profitPerKm = actualProfit / authoritativeVehicleKm`

where the reporting definition of `actualProfit` is the applicable actual operating/financial profit measure; the implementation must name the layer explicitly and must not mix Operating Profit with Available Cash.

### Profit per hour

`profitPerHour = applicableActualProfit / validatedWorkingHours`

Zero denominators return an explicit unavailable/zero-safe result according to the reporting contract; no divide-by-zero value is invented.

### Revenue per KM

`revenuePerKm = revenue / authoritativeVehicleKm`

### Revenue per trip

`revenuePerTrip = revenue / completedTripCount`

### Revenue per hour

`revenuePerHour = revenue / validatedWorkingHours`

### Cost per KM

`costPerKm = operatingCost / authoritativeVehicleKm`

## 20. Reporting periods

The same calculation authority applies to:

- shift
- day
- month
- year
- custom reporting ranges.

Rolling metrics are additional context and must never replace actual period results.

## 21. Data completeness

A calculation must identify whether all required authoritative inputs are available.

If a required input is missing:

- do not silently substitute a guessed value;
- expose the calculation as incomplete/unavailable or use an explicitly defined estimate state;
- preserve the reason for the incomplete result.

## 22. Effective dates and operational date\n\n- Applicable manual source facts carry an explicit business/effective date, separate from createdAt/updatedAt.\n- Period attribution uses the effective date where the source rule requires it; createdAt/updatedAt remain audit chronology only.\n- Active-day evidence follows the 04:00 IST operational-date boundary and requires Work/Shift plus assigned completed rides.\n- Corrections preserve original source history and use the corrected effective date for the affected calculation period.\n\n## 23. Monetary precision

- Monetary boundaries use integer paise.
- Convert to display currency only at presentation boundaries.
- Avoid floating-point monetary accumulation.

## 24. Golden/regression policy

Every changed financial formula requires a deterministic regression vector before deployment.

Regression vectors must cover, where applicable:

- revenue
- operating costs
- operating profit
- Available Cash
- loan principal/interest
- prepayment
- maintenance provision
- compliance provision
- break-even
- driver target/recovery
- zero/empty periods
- missing authoritative inputs
- boundary dates
- active-day versus inactive/off-day target behavior
- carried recovery/surplus behavior without introducing an averaging window

## 25. Calculation ownership map

| Calculation | Authority |
|---|---|
| Revenue | Completed validated trip records |
| Vehicle KM | Shift odometer movement |
| Business KM | Validated trip records |
| Dead KM | Vehicle KM − Business KM |
| Fuel actual | Fuel logs |
| Maintenance actual | Actual maintenance records |
| Loan schedule | Loan + amortization rules |
| Actual loan cash outflow | Loan payment records |
| Actual prepayment cash outflow | Applied prepayment records |
| Compliance planning | Compliance validity + cost |
| Break-even | Loan/compliance daily fixed + vehicle-KM dynamic costs |
| Driver Target | Actual complete Full-Cost Breakeven + fixed monthly surplus; active days affect classification/averages only |

## 26. Current formula conflicts explicitly retired

The following must not return:

- provisions deducted from actual Available Cash;
- scheduled EMI treated as an actual cash payment when unpaid;
- loan principal and interest deducted twice;
- break-even based only on business-trip KM;
- an independent variable-cost-per-hour break-even component without an approved rule;
- arbitrary new smoothing windows for the driver target;
- prorating the fixed monthly Driver Target by active days, days elapsed or days remaining;
- introducing a rolling target/recovery adjustment or arbitrary smoothing window;
- invented “other business costs”.


## 27. Calculation-document authority and supersession

This document is the **sole human-readable arithmetic/calculation authority** for KFE. The business meaning and rule definitions remain solely governed by `KFE_BUSINESS_RULES_REGISTER.md`.

The former `docs/CURRENT-BUSINESS-CALCULATION-AUTHORITY.md` is **superseded and must not be used as a parallel calculation authority**. Its valid calculation-map content is represented here or in the business-rule register. Its conflicting/older formulas are intentionally not carried forward.

Supporting calculation documents may explain, audit, freeze, or evidence a specific area, but they must not define a competing formula or authority. Where a supporting document needs a permanent formula change, amend this specification and the relevant BR rule through the governed change path rather than creating a second authority.


### Fuel history boundary

The current Fuel rate may use valid saved full-tank intervals in the active rolling window. This does not authorize historical Fuel backfill, synthetic fills, or inferred historical readings; historical maturation/backfill remains deferred.
