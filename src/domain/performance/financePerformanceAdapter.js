import { derivePerformance as deriveOperationalPerformance, previousRange as derivePreviousRange } from './performanceEngineV2.js'
import { CALCULATION_STATUS } from './calculationAuthority.js'
import { deriveAuthoritativeBreakEven } from './authoritativeBreakEven.js'
import { deriveOperatingKmForecast } from './operatingKmForecast.js'
import { deriveLoanPosition, calculatePreBusinessLoanRecovery, calculatePreBusinessLoanRecoveryForRange } from '../finance/loanEngine.js'
import { calculateHistoricalMaintenanceRecovery, calculateHistoricalMaintenanceRecoveryForRange } from './performanceEngineV2.js'
import { istMonthRange, istDateKey, istMonthKey } from '../time/ist.js'
import { getApplicableDriverTarget, deriveActiveDayEvidence, deriveAuthoritativeDriverTarget } from './driverTarget.js'
import { calculationEvidence } from './calculationAuthority.js'

const live = records => (records || []).filter(record => !record?.deletedAt && record?.deleted !== true)
const dateOf = value => { const date = value ? new Date(value) : null; return date && !Number.isNaN(date.getTime()) ? date : null }
const money = value => Number.isFinite(Number(value)) ? Number(value) : 0
const businessStartDate = snapshot => {
  const value = snapshot?.businessSetup?.businessStartDate
  if (!value) return null
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(String(value))
  return dateOf(dateOnly ? `${value}T00:00:00+05:30` : value)
}
const asOf = range => dateOf(range?.to) || new Date()
const inRange = (value, range) => { const date = dateOf(value); return !!date && date >= range.from && date <= range.to }
const calendarSerial = value => { const key=istDateKey(value); if(!key)return null; const [y,m,d]=key.split('-').map(Number); return Date.UTC(y,m-1,d)/86400000 }
export const scheduledObligationForRange = (schedule, range, amountField = 'originalEmiAmount') => {
  if (!Array.isArray(schedule)) return null
  const from = calendarSerial(range?.from), to = calendarSerial(range?.to)
  if (from == null || to == null || to < from) return null
  let total = 0
  for (const row of schedule) {
    const amount = Number(row[amountField])
    const periodStart = calendarSerial(row.periodStart)
    const due = calendarSerial(row.dueDate)
    if (!Number.isFinite(amount) || amount < 0) return null
    // Each schedule row represents one monthly obligation. Attribute that full
    // obligation to its covered period's start date, not the later cash due date.
    // This keeps a month-end/next-month due date from making the covered month
    // appear EMI-free, while the separate break-even helper can still prorate.
    const obligationDay = periodStart ?? due
    if (obligationDay == null) return null
    if (obligationDay >= from && obligationDay <= to) total += amount
  }
  return Math.round(total * 100) / 100
}

export const scheduledEmiAccruedForRange = (schedule, range, amountField = 'originalEmiAmount') => {
  if (!Array.isArray(schedule)) return null
  const from=calendarSerial(range?.from),to=calendarSerial(range?.to)
  if(from==null||to==null||to<from)return null
  let total=0
  for(const row of schedule){
    const amount=Number(row[amountField]),start=calendarSerial(row.periodStart),due=calendarSerial(row.dueDate)
    if(!Number.isFinite(amount)||amount<0||start==null||due==null||due<start)return null
    const overlapFrom=Math.max(from,start),overlapTo=Math.min(to+1,due)
    if(overlapTo<=overlapFrom)continue
    total+=amount*((overlapTo-overlapFrom)/(due-start))
  }
  return Math.round(total*100)/100
}

export function deriveFinanceAwarePerformance(snapshot, range, previousPeriod) {
  const base = deriveOperationalPerformance(snapshot, range, previousPeriod)
  const currentAsOf = asOf(range)
  const previousAsOf = asOf(previousPeriod)
  const sourceEvidence = snapshot?.readEvidence || {}
  const readFailed = store => sourceEvidence?.[store]?.status === 'UNAVAILABLE'
  const readFailureReason = store => sourceEvidence?.[store]?.reason || (store ? 'SOURCE_READ_FAILED' : 'SOURCE_UNAVAILABLE')
  const loanStoreReadFailed = readFailed('loans')
  const loanRecords = live(snapshot?.loans)
  const paymentRecords = live(snapshot?.loanPayments)
  const prepaymentRecords = live(snapshot?.prepayments)
  const candidateLoans = loanRecords.filter(loan => { const status = String(loan.status || '').toUpperCase(); return !status || status === 'ACTIVE' }).filter(loan => !dateOf(loan.startDate) || dateOf(loan.startDate) <= currentAsOf)
  const loanSourceFailed = loanStoreReadFailed || (candidateLoans.length > 0 && (readFailed('loan_payments') || readFailed('prepayments')))
  const validCandidateLoans = candidateLoans.filter(loan => loan?.principal != null && String(loan.principal).trim() !== '' && Number.isFinite(Number(loan.principal)) && Number(loan.principal) > 0).filter(loan => loan?.tenureMonths != null && String(loan.tenureMonths).trim() !== '' && Number.isFinite(Number(loan.tenureMonths)) && Number(loan.tenureMonths) > 0).filter(loan => loan?.annualInterestRatePercent != null && String(loan.annualInterestRatePercent).trim() !== '' && Number.isFinite(Number(loan.annualInterestRatePercent)) && Number(loan.annualInterestRatePercent) >= 0).filter(loan => dateOf(loan.startDate))
  // Until multi-loan aggregation is defined by the business rules, refuse to
  // report a single-loan result when more than one active loan is in scope.
  const activeLoan = candidateLoans.length === 1 && validCandidateLoans.length === 1 ? validCandidateLoans[0] : null
  const hasIncompleteActiveLoan = loanSourceFailed || (candidateLoans.length > 0 && !activeLoan)
  const finance = activeLoan ? deriveLoanPosition({ loan: activeLoan, payments: paymentRecords, prepayments: prepaymentRecords, asOf: currentAsOf }) : null
  const previousFinance = activeLoan ? deriveLoanPosition({ loan: activeLoan, payments: paymentRecords, prepayments: prepaymentRecords, asOf: previousAsOf }) : null
  const businessStart = businessStartDate(snapshot)
  const historicalMaintenanceRecovery = readFailed('vehicles') || readFailed('settings') || !live(snapshot?.vehicles).length || !businessStart
    ? NaN
    : calculateHistoricalMaintenanceRecovery({ vehicles: snapshot?.vehicles || [], businessStartDate: businessStart, asOf: currentAsOf })
  const preBusinessRecoveryMonthly = loanSourceFailed || readFailed('settings') || !businessStart
    ? NaN
    : finance ? calculatePreBusinessLoanRecovery({ loan: activeLoan, payments: paymentRecords, prepayments: prepaymentRecords, businessStartDate: businessStart, asOf: currentAsOf }) : hasIncompleteActiveLoan ? NaN : 0
  // Management P/L accrues the scheduled EMI obligation over its covered calendar period,
  // independent of payment status and cash due date. This keeps day/week/month views
  // consistent while ensuring the full obligation is counted once across its period.
  const currentScheduledEmi = loanSourceFailed ? NaN : finance?.schedule ? scheduledEmiAccruedForRange(finance.schedule, range) : hasIncompleteActiveLoan ? NaN : 0
  // Interest reporting remains tied to the scheduled due date; only the P/L EMI
  // obligation is assigned to its covered period. Do not change interest's
  // existing reporting semantics as a side effect of the P/L correction.
  const currentScheduledInterest = finance?.schedule ? finance.schedule.filter(row => inRange(row.dueDate, range)).reduce((sum, row) => sum + money(row.originalInterestComponent), 0) : 0
  const preBusinessRecoveryForPeriod = loanSourceFailed || readFailed('settings') || !businessStart
    ? NaN
    : finance ? calculatePreBusinessLoanRecoveryForRange({ loan: activeLoan, payments: paymentRecords, prepayments: prepaymentRecords, businessStartDate: businessStart, range }) : hasIncompleteActiveLoan ? NaN : 0
  const historicalMaintenanceRecoveryForPeriod = readFailed('vehicles') || readFailed('settings') || !live(snapshot?.vehicles).length || !businessStart
    ? NaN
    : calculateHistoricalMaintenanceRecoveryForRange({ vehicles: snapshot?.vehicles || [], businessStartDate: businessStart, range: range })
  const fullMonthRange = istMonthRange(range?.to) || range
  const breakEvenMonthRange = fullMonthRange
    ? {
        ...fullMonthRange,
        from: businessStart && businessStart > fullMonthRange.from ? businessStart : fullMonthRange.from,
      }
    : range
  const breakEvenEvidenceRange = {
    ...breakEvenMonthRange,
    to: breakEvenMonthRange?.to && breakEvenMonthRange.to > currentAsOf ? currentAsOf : breakEvenMonthRange?.to,
  }
  const operatingKmForecastForBreakEven = deriveOperatingKmForecast({
    shifts: snapshot?.shifts || [],
    from: breakEvenEvidenceRange?.from,
    to: breakEvenMonthRange?.to,
    asOf: currentAsOf,
  })
  const monthlyEvidenceBase = deriveOperationalPerformance(
    snapshot,
    breakEvenEvidenceRange,
    derivePreviousRange(breakEvenEvidenceRange),
  )
  const forecastMonthlyKm = Number(operatingKmForecastForBreakEven?.fullMonthForecastKm)
  const normalizedMonthlyKm = readFailed('shifts') ? NaN : forecastMonthlyKm
  const normalizedMonthlyKmSource = readFailed('shifts') ? 'SHIFT_SOURCE_READ_FAILED' : Number.isFinite(forecastMonthlyKm)
    ? 'CALCULATED_OPERATING_KM_FORECAST'
    : 'UNAVAILABLE'
  const monthlyBase = deriveOperationalPerformance(snapshot, breakEvenMonthRange, derivePreviousRange(breakEvenMonthRange))
  const monthAsOf = asOf(breakEvenMonthRange)
  const monthFinance = activeLoan ? deriveLoanPosition({ loan: activeLoan, payments: paymentRecords, prepayments: prepaymentRecords, asOf: monthAsOf }) : null
  const monthScheduledEmi = hasIncompleteActiveLoan ? NaN : activeLoan && monthFinance ? scheduledEmiAccruedForRange(monthFinance.schedule, breakEvenMonthRange) : activeLoan ? NaN : 0
  const monthPreBusinessRecovery = loanSourceFailed || readFailed('settings') || !businessStart
    ? NaN
    : monthFinance ? calculatePreBusinessLoanRecoveryForRange({ loan: activeLoan, payments: paymentRecords, prepayments: prepaymentRecords, businessStartDate: businessStart, range: breakEvenMonthRange }) : hasIncompleteActiveLoan ? NaN : 0
  const monthHistoricalMaintenanceRecovery = readFailed('vehicles') || readFailed('settings') || !live(snapshot?.vehicles).length || !businessStart
    ? NaN
    : calculateHistoricalMaintenanceRecoveryForRange({ vehicles: snapshot?.vehicles || [], businessStartDate: businessStart, range: breakEvenMonthRange })
  const breakEven = deriveAuthoritativeBreakEven({ breakEvenInputs: snapshot?.breakEvenInputs || [], range: breakEvenMonthRange, loanScheduledObligation: monthScheduledEmi, loanInputAvailable: !!activeLoan && !hasIncompleteActiveLoan && Number.isFinite(Number(monthScheduledEmi)), loanNotApplicable: candidateLoans.length === 0 && !loanSourceFailed, preBusinessRecovery: monthPreBusinessRecovery, historicalMaintenanceRecovery: monthHistoricalMaintenanceRecovery, renewalProvision: readFailed('compliance_records') ? NaN : monthlyBase.renewalProvision, complianceInputAvailable: !readFailed('compliance_records') && live(snapshot?.compliance).length > 0, fuelCostPerKm: monthlyEvidenceBase.breakEvenInputs?.fuelCostPerKm ?? monthlyEvidenceBase.fuelCostPerKm, fuelCostPerKmStatus: readFailed('fuel_logs') ? CALCULATION_STATUS.UNAVAILABLE : monthlyEvidenceBase.breakEvenInputs?.fuelEvidence?.status || CALCULATION_STATUS.UNAVAILABLE, vehicleKm: normalizedMonthlyKm, vehicleKmSource: normalizedMonthlyKmSource })
  // Never surface a partial total as the driver's break-even when loan evidence is incomplete.
  const operatingFailureStore = ['break_even_inputs','fuel_logs','shifts','loans','loan_payments','prepayments','vehicles','settings','compliance_records'].find(store => readFailed(store) && !(store === 'loan_payments' || store === 'prepayments') || ((store === 'loan_payments' || store === 'prepayments') && loanSourceFailed))
  const operatingFailureReason = operatingFailureStore ? readFailureReason(operatingFailureStore) : breakEven.reason || null
  const operatingAvailable = breakEven.available && !operatingFailureStore
  const operatingAmount = operatingAvailable ? breakEven.monthlyBreakEvenRevenue : Number.isFinite(breakEven.indicativeMonthlyBreakEvenRevenue) ? breakEven.indicativeMonthlyBreakEvenRevenue : null
  const operatingBreakeven = {
    available: operatingAvailable,
    status: operatingAvailable ? CALCULATION_STATUS.AUTHORITATIVE : operatingFailureStore ? CALCULATION_STATUS.UNAVAILABLE : breakEven.status,
    amount: operatingAvailable ? breakEven.monthlyBreakEvenRevenue : null,
    indicativeAmount: !operatingAvailable && !operatingFailureStore && breakEven.status === CALCULATION_STATUS.INDICATIVE ? breakEven.indicativeMonthlyBreakEvenRevenue : null,
    reason: operatingFailureReason,
    evidence: breakEven.evidence || null,
    trace: breakEven.trace || null,
  }
  const challanReadFailed = readFailed('traffic_challans')
  const monthFromKey = istDateKey(breakEvenMonthRange?.from)
  const monthToKey = istDateKey(breakEvenMonthRange?.to)
  const relevantChallans = live(snapshot?.trafficChallans).filter(row => {
    const key = istDateKey(row.effectiveDate)
    return key && monthFromKey && monthToKey && key >= monthFromKey && key <= monthToKey
  })
  const invalidChallan = relevantChallans.some(row => !Number.isFinite(Number(row.amount)) || Number(row.amount) <= 0)
  const trafficChallanAmount = relevantChallans.reduce((sum, row) => sum + money(row.amount), 0)
  const fullCostAmount = operatingAvailable && !challanReadFailed && !invalidChallan ? breakEven.monthlyBreakEvenRevenue + trafficChallanAmount : null
  const fullCostBreakeven = {
    available: fullCostAmount != null,
    status: fullCostAmount != null ? CALCULATION_STATUS.AUTHORITATIVE : challanReadFailed || breakEven.status === CALCULATION_STATUS.UNAVAILABLE ? CALCULATION_STATUS.UNAVAILABLE : CALCULATION_STATUS.INDICATIVE,
    amount: fullCostAmount,
    indicativeAmount: fullCostAmount == null && operatingAmount != null && !challanReadFailed ? operatingAmount + trafficChallanAmount : null,
    reason: challanReadFailed ? readFailureReason('traffic_challans') : invalidChallan ? 'INCOMPLETE_TRAFFIC_CHALLAN_INPUT' : operatingFailureReason,
    components: { operatingBreakeven: operatingAmount, trafficChallans: challanReadFailed ? null : trafficChallanAmount },
    evidence: calculationEvidence({ status: fullCostAmount != null ? CALCULATION_STATUS.AUTHORITATIVE : CALCULATION_STATUS.UNAVAILABLE, reason: challanReadFailed ? readFailureReason('traffic_challans') : invalidChallan ? 'INCOMPLETE_TRAFFIC_CHALLAN_INPUT' : operatingFailureReason, dependencies: { operatingBreakeven: operatingBreakeven.status, trafficChallans: !challanReadFailed && !invalidChallan } }),
  }
  const targetReadFailed = readFailed('driver_targets')
  const monthKey = istMonthKey(breakEvenMonthRange?.to)
  const targetRecord = targetReadFailed ? null : getApplicableDriverTarget(snapshot?.driverTargets || [], breakEvenMonthRange?.to)
  const activeDayEvidence = targetReadFailed
    ? { available: false, activeDays: null, reason: readFailureReason('driver_targets') }
    : deriveActiveDayEvidence({ shifts: snapshot?.shifts || [], trips: snapshot?.trips || [], driverId: targetRecord?.driverId, monthKey, readEvidence: sourceEvidence })
  const driverTarget = targetReadFailed
    ? { available: false, status: 'UNAVAILABLE', reason: readFailureReason('driver_targets'), monthlyTarget: null, achievementStatus: 'UNAVAILABLE' }
    : deriveAuthoritativeDriverTarget({
        fullCostBreakeven: fullCostBreakeven.amount,
        fullCostStatus: fullCostBreakeven.status,
        targetRecord,
        activeDayEvidence,
      })

  const breakEvenFuelCost = (breakEven.available || breakEven.status === CALCULATION_STATUS.INDICATIVE) && Number.isFinite(Number(breakEven.fuelCostPerKm)) && breakEven.vehicleKm != null && Number.isFinite(Number(breakEven.vehicleKm))
    ? Number(breakEven.fuelCostPerKm) * Number(breakEven.vehicleKm)
    : NaN
  const breakEvenMaintenanceProvision = (breakEven.available || breakEven.status === CALCULATION_STATUS.INDICATIVE) && Number.isFinite(Number(breakEven.maintenanceProvisionPerKm)) && breakEven.vehicleKm != null && Number.isFinite(Number(breakEven.vehicleKm))
    ? Number(breakEven.maintenanceProvisionPerKm) * Number(breakEven.vehicleKm)
    : NaN
  const breakEvenFinancialObligation = Number.isFinite(Number(monthScheduledEmi))
    ? Number(monthScheduledEmi) + Number(monthPreBusinessRecovery)
    : NaN
  const breakEvenComplianceProvision = Number(monthlyBase.renewalProvision)
  const breakEvenOtherRequired = Number(monthHistoricalMaintenanceRecovery)
  const authoritativeMaintenanceProvision = Number.isFinite(Number(base.maintenanceProvision)) ? Number(base.maintenanceProvision) : NaN
  const provisionRequired = Number.isFinite(authoritativeMaintenanceProvision) && Number.isFinite(Number(base.renewalProvision)) ? authoritativeMaintenanceProvision + Number(base.renewalProvision) : NaN
  const loanUnavailableReason = hasIncompleteActiveLoan ? 'INCOMPLETE_LOAN_INPUTS' : 'NO_ACTIVE_LOAN'
  const loanScheduledObligation = hasIncompleteActiveLoan ? NaN : currentScheduledEmi
  const actualLoanPaid = money(finance?.actualPaid)
  const actualPrepayment = money(finance?.actualPrepayment)
  const actualFinancingOutflow = money(finance?.actualFinancingOutflow)
  const availableCash = money(base.operatingProfit) - actualFinancingOutflow
  const loanProvisionForPeriod = finance && previousFinance ? Math.max(0, money(finance.provisionAccumulated) - money(previousFinance.provisionAccumulated)) : 0
  const totalIndicativeProvision = Number.isFinite(authoritativeMaintenanceProvision) && Number.isFinite(Number(base.renewalProvision)) ? loanProvisionForPeriod + authoritativeMaintenanceProvision + Number(base.renewalProvision) : NaN
  // Frozen management Actual P/L includes the full scheduled EMI obligation.
  // Actual cash movement remains separately represented by actualFinancingOutflow.
  const performanceActualProfit = Number.isFinite(Number(base.operatingProfit)) && Number.isFinite(Number(currentScheduledEmi))
    ? Number(base.operatingProfit) - Number(currentScheduledEmi)
    : NaN
  const performanceProvisionalProfit = Number.isFinite(Number(base.operatingProfit)) && Number.isFinite(Number(currentScheduledEmi)) && Number.isFinite(authoritativeMaintenanceProvision) && Number.isFinite(Number(base.renewalProvision))
    ? Number(base.operatingProfit) - Number(currentScheduledEmi) - authoritativeMaintenanceProvision - Number(base.renewalProvision) - preBusinessRecoveryForPeriod - historicalMaintenanceRecoveryForPeriod
    : NaN
  const actualProfit = performanceActualProfit
  const indicativeProfit = performanceProvisionalProfit
  return {
    ...base, performanceHeadlineActualProfit: performanceActualProfit, performanceHeadlineProvisionalProfit: performanceProvisionalProfit, performanceHeadlineScheduledEmi: currentScheduledEmi, preBusinessRecoveryMonthly, loanScheduledObligation, loanPrincipal: money(finance?.outstandingPrincipal), loanInterest: currentScheduledInterest, loanProvisionAccumulated: money(finance?.provisionAccumulated), loanProvisionBalance: money(finance?.provisionBalance), actualLoanPaid, actualPrepayment, actualFinancingOutflow, availableCash, cashSurplusAfterFinancing: availableCash, maintenanceProvision: authoritativeMaintenanceProvision, historicalMaintenanceRecoveryMonthly: historicalMaintenanceRecovery, historicalMaintenanceRecoveryForPeriod, preBusinessRecoveryForPeriod, provisionRequired, provisionSetAside: provisionRequired, loanProvisionForPeriod, totalIndicativeProvision, actualProfit, indicativeProfit, provisionAdjustedProfit: Number.isFinite(provisionRequired) ? base.operatingProfit - provisionRequired : NaN, operatingBreakeven, fullCostBreakeven, driverTarget, snapshotAsOf: snapshot?.asOf || null,
    breakEvenInputs: { ...(base.breakEvenInputs || {}), scheduledEmiMonthly: monthScheduledEmi, fixedCosts: breakEven.fixedCosts, maintenanceProvisionPerKm: breakEven.maintenanceProvisionPerKm ?? base.breakEvenInputs?.maintenanceProvisionPerKm, vehicleKmBasis: breakEven.vehicleKm ?? null, vehicleKmBasisSource: breakEven.vehicleKmSource || normalizedMonthlyKmSource, normalizedMonthlyKmSource, preBusinessRecoveryMonthly: monthPreBusinessRecovery, historicalMaintenanceRecoveryMonthly: monthHistoricalMaintenanceRecovery, fuelCostPerKm: breakEven.fuelCostPerKm ?? base.breakEvenInputs?.fuelCostPerKm, fuelCostPerKmSource: base.breakEvenInputs?.fuelCostPerKmSource || null, fuelEvidence: base.breakEvenInputs?.fuelEvidence || null, fuelCostMonthly: breakEvenFuelCost, maintenanceProvisionMonthly: breakEvenMaintenanceProvision, financialObligationMonthly: breakEvenFinancialObligation, complianceProvisionMonthly: breakEvenComplianceProvision, otherRequiredMonthly: breakEvenOtherRequired },
    finance: { ...(finance || {}), available: !!finance?.available, reason: finance?.available ? null : loanUnavailableReason, annualInterestRatePercent: finance?.annualInterestRatePercent ?? null, preBusinessRecoveryMonthly, historicalMaintenanceRecoveryMonthly: historicalMaintenanceRecovery, historicalMaintenanceRecoveryForPeriod, businessStartDate: businessStart?.toISOString() || null, previousOutstandingPrincipal: previousFinance?.available ? previousFinance.outstandingPrincipal : null, overdueAmount: finance?.totalOverdue ?? 0, remainingInterest: finance?.remainingInterest ?? 0, scheduledFinalDate: finance?.scheduledFinalDate ?? null, totalInterest: finance?.totalInterest ?? 0 },
    authority: { ...(base.authority || {}), loan: 'CANONICAL_FINANCE_LOAN_ENGINE', operatingBreakeven: 'AUTHORITATIVE_OPERATING_BREAKEVEN', fullCostBreakeven: 'OPERATING_BREAKEVEN_PLUS_TRAFFIC_CHALLANS', driverTarget: driverTarget.authority || null, breakEvenTrace: breakEven.trace || null, actualProfit: 'OPERATING_PROFIT_MINUS_FULL_SCHEDULED_EMI', indicativeProfit: 'PROVISIONAL_PROFIT_AFTER_SCHEDULED_EMI_AND_NORMALIZED_HISTORICAL_RECOVERY' },
    completeness: { ...(base.completeness || {}), loan: !!finance?.available, operatingBreakeven: operatingBreakeven.available, fullCostBreakeven: fullCostBreakeven.available, driverTarget: driverTarget.status === 'AUTHORITATIVE' },
    calculationEvidence: { fuelCostPerKm: base.breakEvenInputs?.fuelEvidence || null, operatingBreakeven: operatingBreakeven.evidence || null, fullCostBreakeven: fullCostBreakeven.evidence || null, driverTarget: { status: driverTarget.status, reason: driverTarget.reason, activeDays: driverTarget.activeDays ?? null, reconciliationStatus: activeDayEvidence.reconciliationStatus || null } },
    indicative: { operatingBreakeven: operatingBreakeven.indicativeAmount, fullCostBreakeven: fullCostBreakeven.indicativeAmount }, breakEvenTrace: breakEven.trace || null,
  }
}
