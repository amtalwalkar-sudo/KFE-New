import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { deriveBreakevenOutputs } from '../domain/performance/breakevenOutputs.js'
import { deriveActiveDayEvidence, deriveAuthoritativeDriverTarget } from '../domain/performance/driverTarget.js'
import { istOperationalDateKey } from '../domain/time/ist.js'
import { normalizeCalculationSnapshot } from '../application/performance/normalizeCalculationSnapshot.js'
import { deriveLoanPosition } from '../domain/finance/loanEngine.js'

const operatingResult = {
  available: true,
  status: 'AUTHORITATIVE',
  monthlyBreakEvenRevenue: 100000,
  reason: null,
}
const both = deriveBreakevenOutputs({ operatingResult, operatingAvailable: true, trafficChallanAmount: 5000 })
assert.equal(both.operatingBreakeven.amount, 100000, 'Operating Breakeven must exclude challans.')
assert.equal(both.fullCostBreakeven.amount, 105000, 'Full-Cost Breakeven must include challans.')
assert.equal(both.operatingBreakeven.status, 'AUTHORITATIVE')
assert.equal(both.fullCostBreakeven.status, 'AUTHORITATIVE')

const challanReadFailure = deriveBreakevenOutputs({
  operatingResult,
  operatingAvailable: true,
  trafficChallanAmount: 0,
  trafficChallanReadFailed: true,
  trafficChallanReadReason: 'TRAFFIC_SOURCE_UNAVAILABLE',
})
assert.equal(challanReadFailure.operatingBreakeven.amount, 100000, 'A challan-source failure must not invalidate Operating Breakeven.')
assert.equal(challanReadFailure.fullCostBreakeven.amount, null)
assert.equal(challanReadFailure.fullCostBreakeven.reason, 'TRAFFIC_SOURCE_UNAVAILABLE')

const invalidChallan = deriveBreakevenOutputs({ operatingResult, operatingAvailable: true, trafficChallanAmount: 0, invalidChallan: true })
assert.equal(invalidChallan.operatingBreakeven.amount, 100000)
assert.equal(invalidChallan.fullCostBreakeven.status, 'UNAVAILABLE')
assert.equal(invalidChallan.fullCostBreakeven.reason, 'INCOMPLETE_TRAFFIC_CHALLAN_INPUT')

const incompleteOperating = deriveBreakevenOutputs({
  operatingResult: { available: false, status: 'INDICATIVE', indicativeMonthlyBreakEvenRevenue: 90000, reason: 'PARTIAL_BREAK_EVEN_COMPONENTS' },
  operatingAvailable: false,
  trafficChallanAmount: 2000,
})
assert.equal(incompleteOperating.operatingBreakeven.amount, null)
assert.equal(incompleteOperating.fullCostBreakeven.amount, null)
assert.equal(incompleteOperating.fullCostBreakeven.status, 'INDICATIVE')

const targetRecord = { driverId: 'driver-1', desiredDriverProfit: 25000, effectiveFrom: '2026-12-01', status: 'ACTIVE' }
const targetOneDay = deriveAuthoritativeDriverTarget({
  fullCostBreakeven: 105000,
  fullCostStatus: 'AUTHORITATIVE',
  targetRecord,
  activeDayEvidence: { available: true, activeDays: 1, actualRevenue: 140000, reconciliationStatus: 'RECONCILED' },
})
const targetTenDays = deriveAuthoritativeDriverTarget({
  fullCostBreakeven: 105000,
  fullCostStatus: 'AUTHORITATIVE',
  targetRecord,
  activeDayEvidence: { available: true, activeDays: 10, actualRevenue: 140000, reconciliationStatus: 'RECONCILED' },
})
assert.equal(targetOneDay.monthlyTarget, 130000)
assert.equal(targetTenDays.monthlyTarget, 130000, 'Active days must not prorate or change the monthly target.')
assert.equal(targetOneDay.averageDailyTarget, 130000)
assert.equal(targetTenDays.averageDailyTarget, 13000)
assert.equal(targetTenDays.achievementStatus, 'ACHIEVED')
assert.equal(targetTenDays.fullCostBreakeven, 105000)

const zeroDays = deriveAuthoritativeDriverTarget({
  fullCostBreakeven: 105000,
  fullCostStatus: 'AUTHORITATIVE',
  targetRecord,
  activeDayEvidence: { available: true, activeDays: 0, actualRevenue: 0, reconciliationStatus: 'RECONCILED' },
})
assert.equal(zeroDays.monthlyTarget, 130000, 'The fixed monthly target remains available with zero active days.')
assert.equal(zeroDays.averageDailyTarget, null)
assert.equal(zeroDays.achievementStatus, 'UNAVAILABLE')
assert.equal(zeroDays.reason, 'ZERO_ACTIVE_DAYS')

const missingEvidence = deriveAuthoritativeDriverTarget({
  fullCostBreakeven: 105000,
  fullCostStatus: 'AUTHORITATIVE',
  targetRecord,
  activeDayEvidence: { available: false, activeDays: null, reason: 'TRIP_SOURCE_READ_FAILED' },
})
assert.equal(missingEvidence.monthlyTarget, 130000)
assert.equal(missingEvidence.achievementStatus, 'UNAVAILABLE')
assert.equal(missingEvidence.reason, 'TRIP_SOURCE_READ_FAILED')

const missingFullCost = deriveAuthoritativeDriverTarget({
  fullCostBreakeven: null,
  fullCostStatus: 'UNAVAILABLE',
  targetRecord,
  activeDayEvidence: { available: true, activeDays: 10, actualRevenue: 140000, reconciliationStatus: 'RECONCILED' },
})
assert.equal(missingFullCost.monthlyTarget, null)
assert.equal(missingFullCost.achievementStatus, 'UNAVAILABLE')

assert.equal(istOperationalDateKey('2027-01-01T03:59:00+05:30'), '2026-12-31')
assert.equal(istOperationalDateKey('2027-01-01T04:00:00+05:30'), '2027-01-01')
const beforeBoundary = deriveActiveDayEvidence({
  driverId: 'driver-1', monthKey: '2026-12',
  shifts: [{ id: 'shift-1', driverId: 'driver-1', revenue: 500, shiftStartAt: '2027-01-01T02:30:00+05:30' }],
  trips: [{ id: 'trip-1', shiftId: 'shift-1', driverId: 'driver-1', status: 'COMPLETED', revenue: 500, tripEndAt: '2027-01-01T03:59:00+05:30' }],
  readEvidence: { shifts: { status: 'AUTHORITATIVE' }, trips: { status: 'AUTHORITATIVE' } },
})
assert.equal(beforeBoundary.activeDays, 1, 'A completed assigned ride before 04:00 belongs to the previous operational day.')
const atBoundary = deriveActiveDayEvidence({
  driverId: 'driver-1', monthKey: '2027-01',
  shifts: [{ id: 'shift-2', driverId: 'driver-1', revenue: 250, shiftStartAt: '2027-01-01T04:00:00+05:30' }],
  trips: [{ id: 'trip-2', shiftId: 'shift-2', driverId: 'driver-1', status: 'COMPLETED', revenue: 250, tripEndAt: '2027-01-01T04:00:00+05:30' }],
  readEvidence: { shifts: { status: 'AUTHORITATIVE' }, trips: { status: 'AUTHORITATIVE' } },
})
assert.equal(atBoundary.activeDays, 1, 'A completed assigned ride at 04:00 belongs to the new operational day.')

const shiftOnly = deriveActiveDayEvidence({
  driverId: 'driver-1', monthKey: '2026-12',
  shifts: [{ id: 'shift-3', driverId: 'driver-1', revenue: 0, shiftStartAt: '2026-12-03T09:00:00+05:30' }],
  trips: [],
  readEvidence: { shifts: { status: 'AUTHORITATIVE' }, trips: { status: 'AUTHORITATIVE' } },
})
assert.equal(shiftOnly.activeDays, 0, 'A Shift without an assigned completed ride is not an active day.')
const sourceFailure = deriveActiveDayEvidence({
  driverId: 'driver-1', monthKey: '2026-12',
  shifts: [], trips: [],
  readEvidence: { shifts: { status: 'AUTHORITATIVE' }, trips: { status: 'UNAVAILABLE', reason: 'TRIP_READ_FAILURE' } },
})
assert.equal(sourceFailure.available, false)
assert.equal(sourceFailure.reason, 'TRIP_READ_FAILURE')

const mismatch = deriveActiveDayEvidence({
  driverId: 'driver-1', monthKey: '2026-12',
  shifts: [{ id: 'shift-4', driverId: 'driver-1', revenue: 900, shiftStartAt: '2026-12-04T09:00:00+05:30' }],
  trips: [{ id: 'trip-4', shiftId: 'shift-4', driverId: 'driver-1', status: 'COMPLETED', revenue: 500, tripEndAt: '2026-12-04T11:00:00+05:30' }],
  readEvidence: { shifts: { status: 'AUTHORITATIVE' }, trips: { status: 'AUTHORITATIVE' } },
})
assert.equal(mismatch.reconciliationStatus, 'RECONCILIATION_MISMATCH')
assert.equal(deriveAuthoritativeDriverTarget({
  fullCostBreakeven: 105000,
  fullCostStatus: 'AUTHORITATIVE',
  targetRecord,
  activeDayEvidence: mismatch,
}).achievementStatus, 'UNAVAILABLE')

const rawSnapshot = { asOf: '2026-12-11T12:00:00.000Z', readEvidence: { traffic_challans: { status: 'AUTHORITATIVE' } }, trafficChallans: [{ id: 'c1', effectiveDate: '2026-12-05', amount: 500 }] }
const normalized = normalizeCalculationSnapshot(rawSnapshot)
assert.equal(normalized.asOf, rawSnapshot.asOf)
assert.deepEqual(normalized.readEvidence, rawSnapshot.readEvidence)
assert.equal(normalized.trafficChallans[0].amount, 500)
const normalizedLoan = normalizeCalculationSnapshot({ loanTransactions: [
  { id: 'emi-1', loanId: 'loan-1', type: 'EMI_PAYMENT', paymentDate: '2026-12-05', amount: 10000, status: 'CONFIRMED' },
  { id: 'pre-1', loanId: 'loan-1', type: 'PREPAYMENT', paymentDate: '2026-01-15', amount: 5000, status: 'CONFIRMED' },
] })
assert.equal(normalizedLoan.loanPayments[0].paidOn, '2026-12-05')
assert.equal(normalizedLoan.prepayments[0].paidOn, '2026-01-15')
const loanPosition = deriveLoanPosition({ loan: { id: 'loan-1', principal: 120000, tenureMonths: 12, startDate: '2026-01-01', annualInterestRatePercent: 12 }, payments: [], prepayments: normalizedLoan.prepayments, asOf: '2026-12-31' })
assert.equal(loanPosition.available, true)
assert.equal(loanPosition.schedule[0].prepaymentApplied, 5000, 'Confirmed canonical PREPAYMENT transactions must affect the loan schedule.')

const repositorySource = await readFile(new URL('../repositories/performanceRepository.js', import.meta.url), 'utf8')
assert.match(repositorySource, /const asOf = new Date\(\)\.toISOString\(\)/)
assert.match(repositorySource, /db\.transaction\(\[\.\.\.PERFORMANCE_STORES\], 'readonly'\)/)
assert.match(repositorySource, /readEvidence/)
assert.match(repositorySource, /event\.preventDefault\(\)/)
assert.match(repositorySource, /event\.stopPropagation\(\)/)
const serviceSource = await readFile(new URL('../application/performance/phaseOnePerformanceService.js', import.meta.url), 'utf8')
assert.match(serviceSource, /snapshotAsOf: snapshot\.asOf/)

const adminForms = await readFile(new URL('../application/admin/adminFormDefinitions.js', import.meta.url), 'utf8')
const loanRepository = await readFile(new URL('../repositories/loanRepaymentRepository.js', import.meta.url), 'utf8')
const loanPanel = await readFile(new URL('../components/admin/LoanManagementPanel.vue', import.meta.url), 'utf8')
const visualSmoke = await readFile(new URL('../../tools/phase4-runtime-visual-smoke.mjs', import.meta.url), 'utf8')
assert.match(adminForms, /driverTarget:/)
assert.match(adminForms, /breakEvenInputs:/)
assert.match(adminForms, /trafficChallan:/)
assert.match(adminForms, /Monthly surplus above Full-Cost Breakeven/)
assert.match(adminForms, /date\('effectiveDate','Challan date'/)
assert.match(loanRepository, /async update\(loan, transactionId/)
assert.match(loanPanel, /loan-payment-correction/)
assert.match(loanPanel, /Edit payment on/)
assert.match(visualSmoke, /admin-financial-input-mobile\.png/)
assert.match(visualSmoke, /admin-financial-correction-mobile\.png/)
assert.match(visualSmoke, /performance-financial-mobile\.png/)
assert.match(visualSmoke, /Loan payment correction must retain its audit history/)

const performanceView = await readFile(new URL('../views/PerformanceView.vue', import.meta.url), 'utf8')
assert.match(performanceView, /Operating Breakeven/)
assert.match(performanceView, /Full-Cost Breakeven/)
assert.match(performanceView, /Driver Monthly Target/)
assert.match(performanceView, /Active days affect achievement classification/)
assert.doesNotMatch(performanceView, /\{\{\s*record\.id\s*\}\}/)

console.log('Phase 3 financial closeout contract: PASS — separate breakeven outputs, challan isolation, fixed monthly target, 04:00 active days, source failures and snapshot evidence.')
