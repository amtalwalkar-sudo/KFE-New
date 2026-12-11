import { CALCULATION_STATUS, calculationEvidence } from './calculationAuthority.js'

export function deriveBreakevenOutputs({
  operatingResult = {},
  operatingAvailable = !!operatingResult.available,
  operatingFailureReason = operatingResult.reason || null,
  trafficChallanAmount = 0,
  trafficChallanReadFailed = false,
  trafficChallanReadReason = 'TRAFFIC_CHALLAN_SOURCE_READ_FAILED',
  invalidChallan = false,
} = {}) {
  const operatingAmount = Number.isFinite(Number(operatingResult.monthlyBreakEvenRevenue))
    ? Number(operatingResult.monthlyBreakEvenRevenue)
    : null
  const indicativeOperatingAmount = Number.isFinite(Number(operatingResult.indicativeMonthlyBreakEvenRevenue))
    ? Number(operatingResult.indicativeMonthlyBreakEvenRevenue)
    : null
  const operatingBreakeven = {
    available: !!operatingAvailable,
    status: operatingAvailable ? CALCULATION_STATUS.AUTHORITATIVE : operatingFailureReason ? CALCULATION_STATUS.UNAVAILABLE : operatingResult.status || CALCULATION_STATUS.UNAVAILABLE,
    amount: operatingAvailable ? operatingAmount : null,
    indicativeAmount: !operatingAvailable && !operatingFailureReason && operatingResult.status === CALCULATION_STATUS.INDICATIVE ? indicativeOperatingAmount : null,
    reason: operatingAvailable ? null : operatingFailureReason || operatingResult.reason || 'OPERATING_BREAKEVEN_INCOMPLETE',
    evidence: operatingResult.evidence || null,
    trace: operatingResult.trace || null,
  }
  const challanTotal = Number(trafficChallanAmount)
  const challanValid = Number.isFinite(challanTotal) && challanTotal >= 0
  const fullCostAmount = operatingAvailable && !trafficChallanReadFailed && !invalidChallan && challanValid
    ? operatingAmount + challanTotal
    : null
  const fullCostReason = trafficChallanReadFailed
    ? trafficChallanReadReason
    : invalidChallan || !challanValid
      ? 'INCOMPLETE_TRAFFIC_CHALLAN_INPUT'
      : operatingBreakeven.reason
  const fullCostBreakeven = {
    available: fullCostAmount != null,
    status: fullCostAmount != null
      ? CALCULATION_STATUS.AUTHORITATIVE
      : trafficChallanReadFailed || invalidChallan || !challanValid || operatingBreakeven.status === CALCULATION_STATUS.UNAVAILABLE
        ? CALCULATION_STATUS.UNAVAILABLE
        : CALCULATION_STATUS.INDICATIVE,
    amount: fullCostAmount,
    indicativeAmount: fullCostAmount == null && indicativeOperatingAmount != null && !trafficChallanReadFailed && !invalidChallan && challanValid
      ? indicativeOperatingAmount + challanTotal
      : null,
    reason: fullCostReason,
    components: {
      operatingBreakeven: operatingBreakeven.amount ?? operatingBreakeven.indicativeAmount,
      trafficChallans: trafficChallanReadFailed || invalidChallan ? null : challanTotal,
    },
    evidence: calculationEvidence({
      status: fullCostAmount != null ? CALCULATION_STATUS.AUTHORITATIVE : CALCULATION_STATUS.UNAVAILABLE,
      reason: fullCostReason,
      dependencies: {
        operatingBreakeven: operatingBreakeven.status,
        trafficChallans: !trafficChallanReadFailed && !invalidChallan && challanValid,
      },
    }),
  }
  return { operatingBreakeven, fullCostBreakeven }
}
