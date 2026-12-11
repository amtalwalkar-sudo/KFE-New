# KFE Calculation Specification

**Status:** AUTHORITATIVE — arithmetic, calculation inputs, units, time basis and source dependencies  
**Business meaning:** `KFE_BUSINESS_RULES_REGISTER.md`  
**Data model:** `docs/KFE-CANONICAL-DATA-CONTRACT.md`

This specification restores the calculation authority removed under the superseded simplified product scope. Where this document and older supporting audits disagree with the current business-rule register, the business-rule register controls meaning; this document controls arithmetic and dependency implementation.

## 1. Calculation authority and evidence states

- Calculations belong to the domain layer. Application coordinates reads and snapshots; UI only renders read models.
- Every changed financial formula requires deterministic regression vectors.
- Derived values must be reproducible from authoritative persisted inputs.
- Every result exposes completeness/evidence and source failure reasons.
- **AUTHORITATIVE** means all required inputs are present and qualified. **INDICATIVE** is display-only and cannot feed an authoritative downstream result. **UNAVAILABLE** means a required input is missing, invalid or failed.
- Never silently substitute a placeholder, stale cached total, inferred source amount or zero for a missing required input.

## 2. Revenue and actual operating performance

Canonical Shift revenue is the projection of eligible completed-trip fares plus recorded cancellation fees. Blank/not-applicable cancellation fee is zero; a prior fare must not be reused as a cancellation fee. Soft-deleted records do not contribute.

Financial Revenue applies the recorded toll/parking treatment:
- INCLUDED toll/parking are deducted from customer-paid Shift revenue as pass-through amounts and must not be deducted again as operating expenses.
- EXCLUDED toll/parking remain actual operating expenses and are counted once.

`operatingCost = fuel + excludedToll + excludedParking + actualMaintenance`

`operatingProfit = financialRevenue - operatingCost`

Actual maintenance invoices remain distinct from maintenance provision. Provisions do not become actual expense or cash payment until settled.

## 3. Financing, provisions and cash

`actualFinancingOutflow = actualLoanPayments + actualAppliedPrepayments`

`availableCash = operatingProfit - actualFinancingOutflow`

Scheduled but unpaid EMI is an obligation, not an actual cash payment. Loan schedule, principal/interest, actual payment and applied prepayment remain distinct. No financing amount may be deducted twice.

Provision planning remains distinct from actual expenses and cash. Maintenance and compliance provisions follow their approved KM/time and validity-period rules. A provision is not a payment.

## 4. Fuel and historical kilometre projection

Fuel cost/km uses qualified consecutive full-tank intervals. The first full-tank fill establishes the baseline; partial fills contribute to recorded fuel spending but do not independently create a full-tank interval. A malformed, incomplete or unsupported interval is not silently bridged.

Historical interval-to-daily-kilometre projection must preserve source interval boundaries and effective dates. It may feed Full-Cost only through the approved projection contract. Correction, retry, incomplete-interval and unsupported-date cases require deterministic regressions. Maintenance history remains an independent source and must not be mutated by projection.

## 5. Operating Breakeven

Operating Breakeven is the amount of revenue required to cover the approved operating-cost categories for the applicable reporting basis.

- Include approved operating fuel, actual/approved maintenance cost or provision, and the applicable operating toll/parking treatment.
- Exclude traffic challans.
- Use the approved vehicle-kilometre basis and effective-date rules.
- Do not include financing, compliance or other non-operating items unless the business-rule register explicitly classifies them as operating.
- Missing required operating inputs produce an incomplete/unavailable result with the source-specific reason.

The exact category/source map is recorded in the authority matrix and the business-rule register. Do not infer an amount from a missing source.

## 6. Full-Cost Breakeven

Full-Cost Breakeven is a separate output covering the complete approved cost obligation for the applicable monthly basis.

- Include all approved operating cost dependencies.
- Include traffic challans as a non-operating cost in Full-Cost; traffic challans are not part of Operating Breakeven.
- Include the approved financing/EMI and compliance/renewal obligations and approved historical/pre-business recovery treatment only where the authoritative source and effective period qualify.
- Apply the approved fuel and maintenance projection rules using the authoritative vehicle-kilometre basis.
- Preserve the source lineage, unit, effective date, period and completeness status for every component.
- Do not publish a single ambiguous “breakeven” number where Operating and Full-Cost differ.

Full-Cost must be built from isolated source reads. Each read returns its own result, status and failure reason. Application orchestration shares common prerequisites, then carries each read's failure reason to the component that depends on it. One source failure must not mark unrelated components failed; no dependent total may be labelled complete when a required source is missing.

## 7. Driver Target

Driver Target uses the **actual complete Full-Cost Breakeven** result.

`monthlyDriverTarget = fullCostBreakeven + fixedMonthlySurplus`

- The monthly surplus is fixed for the month and is not prorated by active days.
- Active days influence classification and averages only; they do not change the monthly target amount.
- Active-day evidence is Work/Shift plus assigned completed rides, classified by the 04:00 operational-date boundary.
- A day is not counted merely because a shift record exists if the required assigned completed-ride evidence is absent.
- Missing/incomplete Full-Cost Breakeven, missing active-day evidence, zero active days, source failures, reconciliation mismatches or inconsistent snapshots must produce explicit unavailable/incomplete states, never false achievement.
- Target achievement is evaluated against the monthly target and actuals using the approved reporting-period semantics. No legacy rolling recovery, daily proration or inferred-cost substitute may override this rule.

The calculation must use one consistent as-of snapshot of source inputs, Full-Cost Breakeven and active-day evidence.

## 8. Period, timezone and effective-date rules

- Calendar timezone is IST / `Asia/Kolkata`.
- Operational day boundary for Work/Shift-derived active days is 04:00 IST.
- Manual source facts carry a business/effective date distinct from createdAt/updatedAt.
- Use the effective date for the calculation period when the source rule specifies it; use created/updated timestamps only for audit and record chronology.
- Historical/as-of calculations must exclude future facts and must reproduce the source snapshot used.
- Corrections preserve the original audit trail and apply the corrected effective date to the appropriate period.

## 9. Precision and regression policy

- Monetary calculations use integer paise at domain boundaries where the canonical model supports it; display currency formatting occurs only in presentation.
- Explicitly define units, rounding, period inclusivity, date/timezone and source qualification in each formula.
- Add golden vectors for operating/full-cost distinction, traffic challans, source failures, missing/incomplete inputs, zero values, effective-date corrections, 04:00 boundaries, historical intervals, Driver Target and snapshot consistency.
- Never change expected values merely to make a test pass; the expected value must follow the approved rule.

## 10. Ownership map

| Responsibility | Owner |
|---|---|
| Source facts, effective dates and relationships | Canonical repositories / data contract |
| Formula and invariants | Domain |
| Independent source reads and shared prerequisites | Application orchestration |
| Component-specific failure propagation | Application read model |
| Display labels, periods and correction interaction | Presentation |
| Browser/Room parity and recovery | Persistence/application integration |
| Golden vectors and regressions | Test suite |

## 11. Supersession

This specification supersedes the earlier calculation document's Driver Target rules that prorated a monthly target across remaining eligible days or applied a rolling recovery balance. Those older rules are historical only where they conflict with the current approved fixed monthly surplus rule. It also supersedes the simplified-scope exclusion of Operating Breakeven, Full-Cost Breakeven and Driver Target.
