import { istDateKey, istMonthKey, istOperationalDateKey } from '../time/ist.js'

const finite = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)
const live = records => (Array.isArray(records) ? records : []).filter(record => !record?.deletedAt && record?.deleted !== true)
const dateInMonth = (value, monthKey) => istMonthKey(value) === monthKey

export function getApplicableDriverTarget(driverTargets = [], asOf = new Date()) {
  const monthKey = istMonthKey(asOf)
  const dayKey = istDateKey(asOf)
  if (!monthKey || !dayKey) return null
  return live(driverTargets)
    .filter(record => record?.active !== false && String(record?.status || '').toUpperCase() !== 'INACTIVE')
    .filter(record => {
      const from = istDateKey(record?.effectiveFrom || record?.validFrom || record?.startDate) || '0000-01-01'
      const until = istDateKey(record?.effectiveUntil || record?.validUntil || record?.endDate) || '9999-12-31'
      return from.slice(0, 7) <= monthKey && until.slice(0, 7) >= monthKey
    })
    .sort((a, b) => {
      const af = istDateKey(a?.effectiveFrom || a?.validFrom || a?.startDate) || ''
      const bf = istDateKey(b?.effectiveFrom || b?.validFrom || b?.startDate) || ''
      return bf.localeCompare(af) || String(b?.updatedAt || b?.createdAt || '').localeCompare(String(a?.updatedAt || a?.createdAt || ''))
    })[0] || null
}

/** Active-day evidence requires Work/Shift plus an assigned completed ride. */
export function deriveActiveDayEvidence({ shifts = [], trips = [], driverId, monthKey, readEvidence = {} } = {}) {
  const shiftRead = readEvidence.shifts
  const tripRead = readEvidence.trips
  if (shiftRead?.status === 'UNAVAILABLE' || tripRead?.status === 'UNAVAILABLE') {
    return { available: false, activeDays: null, reason: shiftRead?.reason || tripRead?.reason || 'ACTIVE_DAY_SOURCE_READ_FAILED', source: 'WORK_SHIFT_AND_ASSIGNED_COMPLETED_RIDES' }
  }
  if (!driverId || !monthKey) return { available: false, activeDays: null, reason: 'MISSING_DRIVER_OR_MONTH', source: 'WORK_SHIFT_AND_ASSIGNED_COMPLETED_RIDES' }
  const shiftById = new Map(live(shifts).filter(shift => shift?.id).map(shift => [shift.id, shift]))
  const completedByShift = new Map()
  const tripsByShift = new Map()
  for (const trip of live(trips)) {
    if (!trip?.shiftId) continue
    if (!tripsByShift.has(trip.shiftId)) tripsByShift.set(trip.shiftId, [])
    tripsByShift.get(trip.shiftId).push(trip)
    if (String(trip?.status || '').toUpperCase() !== 'COMPLETED') continue
    const shift = shiftById.get(trip.shiftId)
    if (!shift) continue
    const shiftDriver = shift.driverId || shift.assignedDriverId || null
    const tripDriver = trip.driverId || trip.assignedDriverId || null
    if (shiftDriver && shiftDriver !== driverId) continue
    if (tripDriver && tripDriver !== driverId) continue
    if (!shiftDriver && !tripDriver) continue
    const eventAt = trip.tripEndAt || trip.tripStartAt || shift.shiftEndAt || shift.shiftStartAt
    const operationalDate = istOperationalDateKey(eventAt)
    if (!operationalDate || !dateInMonth(operationalDate, monthKey)) continue
    if (!completedByShift.has(shift.id)) completedByShift.set(shift.id, { operationalDate, trips: [] })
    completedByShift.get(shift.id).trips.push(trip)
  }
  const days = new Set([...completedByShift.values()].map(item => item.operationalDate))
  const activeDays = days.size
  let actualRevenue = 0
  let reconciliationStatus = 'RECONCILED'
  for (const [shiftId, evidence] of completedByShift) {
    const shift = shiftById.get(shiftId)
    const shiftRevenue = finite(shift?.revenue)
    if (shiftRevenue == null || shiftRevenue < 0) {
      reconciliationStatus = 'INCOMPLETE_SHIFT_REVENUE'
      continue
    }
    const allShiftTrips = tripsByShift.get(shiftId) || []
    const completeTripValues = allShiftTrips.every(trip => {
      const status = String(trip?.status || '').toUpperCase()
      return status === 'CANCELLED' ? finite(trip.cancelledRevenue) != null : status !== 'COMPLETED' || finite(trip.revenue) != null
    })
    const tripRevenue = allShiftTrips.reduce((sum, trip) => {
      const status = String(trip?.status || '').toUpperCase()
      if (status === 'CANCELLED') return sum + (finite(trip.cancelledRevenue) ?? 0)
      if (status === 'COMPLETED') return sum + (finite(trip.revenue) ?? 0)
      return sum
    }, 0)
    if (completeTripValues && Math.abs(tripRevenue - shiftRevenue) > 0.01) reconciliationStatus = 'RECONCILIATION_MISMATCH'
    if (!completeTripValues) reconciliationStatus = 'INCOMPLETE_TRIP_REVENUE'
    actualRevenue += shiftRevenue
  }
  return { available: true, activeDays, actualRevenue: reconciliationStatus === 'INCOMPLETE_SHIFT_REVENUE' ? null : actualRevenue, reconciliationStatus, qualifyingShiftCount: completedByShift.size, source: 'WORK_SHIFT_AND_ASSIGNED_COMPLETED_RIDES', operationalDateBoundary: '04:00 IST' }
}

export function deriveAuthoritativeDriverTarget({ fullCostBreakeven = null, fullCostStatus = 'UNAVAILABLE', targetRecord = null, activeDayEvidence = null } = {}) {
  const fullCost = finite(fullCostBreakeven)
  const monthlySurplus = finite(targetRecord?.desiredDriverProfit)
  if (fullCostStatus !== 'AUTHORITATIVE' || fullCost == null) return { available: false, status: 'UNAVAILABLE', reason: 'FULL_COST_BREAKEVEN_NOT_AUTHORITATIVE', monthlyTarget: null, achievementStatus: 'UNAVAILABLE' }
  if (!targetRecord || monthlySurplus == null || monthlySurplus < 0) return { available: false, status: 'UNAVAILABLE', reason: 'MISSING_MONTHLY_SURPLUS_TARGET', monthlyTarget: null, achievementStatus: 'UNAVAILABLE' }
  const monthlyTarget = fullCost + monthlySurplus
  if (!activeDayEvidence?.available) return { available: true, status: 'TARGET_READY', reason: activeDayEvidence?.reason || 'ACTIVE_DAY_EVIDENCE_UNAVAILABLE', monthlyTarget, activeDays: null, averageDailyTarget: null, actualRevenue: null, achievementStatus: 'UNAVAILABLE' }
  const activeDays = Number(activeDayEvidence.activeDays)
  if (!Number.isInteger(activeDays) || activeDays <= 0) return { available: true, status: 'TARGET_READY', reason: 'ZERO_ACTIVE_DAYS', monthlyTarget, activeDays: 0, averageDailyTarget: null, actualRevenue: 0, achievementStatus: 'UNAVAILABLE' }
  if (activeDayEvidence.reconciliationStatus !== 'RECONCILED') return { available: true, status: 'TARGET_READY', reason: activeDayEvidence.reconciliationStatus, monthlyTarget, activeDays, averageDailyTarget: monthlyTarget / activeDays, actualRevenue: activeDayEvidence.actualRevenue, achievementStatus: 'UNAVAILABLE' }
  const actualRevenue = finite(activeDayEvidence.actualRevenue)
  if (actualRevenue == null) return { available: true, status: 'TARGET_READY', reason: 'ACTUAL_REVENUE_UNAVAILABLE', monthlyTarget, activeDays, averageDailyTarget: monthlyTarget / activeDays, actualRevenue: null, achievementStatus: 'UNAVAILABLE' }
  return { available: true, status: 'AUTHORITATIVE', reason: null, monthlyTarget, monthlySurplus, fullCostBreakeven: fullCost, activeDays, averageDailyTarget: monthlyTarget / activeDays, averageDailyActual: actualRevenue / activeDays, actualRevenue, surplusAgainstTarget: actualRevenue - monthlyTarget, achievementStatus: actualRevenue >= monthlyTarget ? 'ACHIEVED' : 'NOT_ACHIEVED', authority: 'ACTUAL_FULL_COST_BREAKEVEN_PLUS_FIXED_MONTHLY_SURPLUS' }
}
