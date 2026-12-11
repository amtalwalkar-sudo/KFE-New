<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { PhaseOnePerformanceService } from '../application/performance/phaseOnePerformanceService.js'
import { createCoalescedRefresh } from '../application/performance/performanceRefreshCoordinator.js'
import '../styles/performance.css'

const today = PhaseOnePerformanceService.getTodayDateKey()
const startDate = ref(today)
const endDate = ref(today)
const invalidDateRange = computed(() => !startDate.value || !endDate.value || endDate.value < startDate.value)
const overview = ref(null)
const loading = ref(false)
const error = ref('')
let requestVersion = 0
let unsubscribeCanonicalChanges = null

const relevantStores = new Set(['shifts', 'trips', 'fuel_logs', 'settings', 'vehicles', 'drivers', 'compliance_records', 'maintenance_records', 'loans', 'loan_transactions', 'loan_payments', 'prepayments', 'driver_targets', 'break_even_inputs', 'settlements', 'financial_period_snapshots', 'traffic_challans'])
const refresh = createCoalescedRefresh(async () => {
  const version = ++requestVersion
  loading.value = true
  error.value = ''
  try {
    const result = await PhaseOnePerformanceService.getOverview({ startDate: startDate.value, endDate: endDate.value })
    if (version === requestVersion) overview.value = result
  } catch (cause) {
    if (version === requestVersion) error.value = cause?.message || 'Performance could not be loaded.'
  } finally {
    if (version === requestVersion) loading.value = false
  }
})
const load = () => refresh.request()

const money = value => value == null || !Number.isFinite(Number(value))
  ? 'Unavailable'
  : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(value))
const costPerKm = value => value == null || !Number.isFinite(Number(value))
  ? 'Unavailable'
  : money(value) + '/km'
const calculationStatus = result => result?.status === 'AUTHORITATIVE'
  ? 'Based on complete saved records'
  : result?.status === 'INDICATIVE'
    ? 'Some required information is incomplete'
    : 'Unavailable until required information is complete'
const breakevenMessage = (result, kind) => {
  if (result?.status === 'AUTHORITATIVE') return 'Complete for the selected month.'
  if (result?.reason === 'NO_BREAK_EVEN_COMPONENTS_ENTERED') return 'Add the required cost and vehicle inputs in Admin.'
  if (result?.reason === 'PARTIAL_BREAK_EVEN_COMPONENTS') return 'Some required cost, fuel or vehicle records are missing.'
  if (result?.reason === 'PROVISIONAL_RECOVERY_EVIDENCE') return 'Business start date or opening odometer information is incomplete.'
  if (result?.reason === 'PROVISIONAL_FUEL_OR_KM_EVIDENCE') return 'Complete valid full-tank fuel and vehicle-kilometre records.'
  if (kind === 'fullCost' && result?.reason === 'INCOMPLETE_TRAFFIC_CHALLAN_INPUT') return 'A traffic challan needs a valid date and amount.'
  if (kind === 'fullCost' && result?.reason) return 'Traffic challan records could not be confirmed. Full-Cost Breakeven is unavailable.'
  return 'Required finance records could not be confirmed. Review the relevant Admin entries.'
}
const driverTargetMessage = target => {
  const messages = {
    FULL_COST_BREAKEVEN_NOT_AUTHORITATIVE: 'Full-Cost Breakeven is not complete yet.',
    MISSING_MONTHLY_SURPLUS_TARGET: 'Set the monthly surplus in Admin.',
    ZERO_ACTIVE_DAYS: 'No qualifying active days yet.',
    RECONCILIATION_MISMATCH: 'Ride totals need review before achievement can be confirmed.',
    INCOMPLETE_SHIFT_REVENUE: 'A completed shift is missing its saved revenue total.',
  }
  if (target?.achievementStatus === 'ACHIEVED') return 'Monthly target achieved.'
  if (target?.achievementStatus === 'NOT_ACHIEVED') return 'Monthly target not yet achieved.'
  return messages[target?.reason] || 'Achievement is unavailable until the required activity records are complete.'
}

watch([startDate, endDate], () => {
  if (invalidDateRange.value) {
    requestVersion += 1
    overview.value = null
    loading.value = false
    error.value = 'Choose a valid date range: the end date must be on or after the start date.'
    return
  }
  error.value = ''
  void load()
})
onMounted(() => {
  unsubscribeCanonicalChanges = PhaseOnePerformanceService.subscribeDataChanges(({ stores = [] } = {}) => {
    if (!stores.length || stores.some(store => relevantStores.has(store))) void load()
  })
  void load()
})
onUnmounted(() => {
  unsubscribeCanonicalChanges?.()
  refresh.dispose()
  requestVersion += 1
})
</script>

<template>
  <section class="performance-page" aria-labelledby="performance-title">
    <header class="performance-heading">
      <div class="performance-title-group">
        <h1 id="performance-title">Performance</h1>
        
      </div>
      <div class="performance-period performance-date-range" aria-label="Choose Performance date range">
        <label>
          <span>From</span>
          <input v-model="startDate" type="date" aria-label="Performance start date" :aria-invalid="invalidDateRange">
        </label>
        <label>
          <span>To</span>
          <input v-model="endDate" type="date" aria-label="Performance end date" :aria-invalid="invalidDateRange">
        </label>
      </div>
      <span class="performance-screen-reader-only">Showing {{ startDate }} to {{ endDate }} (IST)</span>
    </header>

    <p v-if="error" class="performance-message performance-error" role="alert">{{ error }}</p>
    <p v-else-if="loading && !overview" class="performance-message" role="status">Loading performance…</p>

    <template v-if="overview && !error">
      <p class="performance-period-note">{{ startDate }} to {{ endDate }} (IST) · Based on saved records</p>
      <section class="performance-metric-grid" aria-label="Performance metrics">
        <article class="performance-metric performance-metric-highlight">
          <span>Income after fuel</span>
          <strong>{{ money(overview.incomeAfterFuel) }}</strong>
          <small>Fare income + cancellation fees − fuel spending</small>
        </article>
        <article class="performance-metric">
          <span>Fare income</span>
          <strong>{{ money(overview.fareIncome) }}</strong>
          <small>Shift revenue excluding cancellation fees</small>
        </article>
        <article class="performance-metric">
          <span>Fuel spending</span>
          <strong>{{ money(overview.fuelSpending) }}</strong>
          <small>Saved fuel entries in range</small>
        </article>
        <article class="performance-metric">
          <span>Completed rides</span>
          <strong>{{ overview.completedRides.toLocaleString('en-IN') }}</strong>
          <small>Completed in selected dates</small>
        </article>
        <article class="performance-metric">
          <span>Cancellation fees</span>
          <strong>{{ money(overview.cancellationFees) }}</strong>
          <small>Blank saved fees = ₹0</small>
        </article>
        <article class="performance-metric">
          <span>Fuel cost per km</span>
          <strong>{{ costPerKm(overview.fuelCostPerKm) }}</strong>
          <small>{{ overview.fuelCostPerKmSource === 'FULL_TANK_INTERVAL' ? 'Full-tank odometer intervals' : 'Needs two valid full-tank readings' }}</small>
        </article>
      </section>
      <section class="performance-metric-grid" aria-label="Breakeven and Driver Target">
        <article class="performance-metric">
          <span>Operating Breakeven</span>
          <strong>{{ money(overview.operatingBreakeven?.amount) }}</strong>
          <small>Excludes traffic challans</small>
          <small>{{ calculationStatus(overview.operatingBreakeven) }}</small>
          <small>{{ breakevenMessage(overview.operatingBreakeven, 'operating') }}</small>
        </article>
        <article class="performance-metric">
          <span>Full-Cost Breakeven</span>
          <strong>{{ money(overview.fullCostBreakeven?.amount) }}</strong>
          <small>Includes traffic challans</small>
          <small>{{ calculationStatus(overview.fullCostBreakeven) }}</small>
          <small>{{ breakevenMessage(overview.fullCostBreakeven, 'fullCost') }}</small>
        </article>
        <article class="performance-metric performance-metric-highlight">
          <span>Driver Monthly Target</span>
          <strong>{{ money(overview.driverTarget?.monthlyTarget) }}</strong>
          <small>Full-Cost Breakeven + fixed monthly surplus</small>
          <small>{{ driverTargetMessage(overview.driverTarget) }}</small>
          <small v-if="overview.driverTarget?.activeDays > 0">{{ overview.driverTarget.activeDays }} active days · Average {{ money(overview.driverTarget.averageDailyTarget) }} per active day</small>
        </article>
      </section>
      <p class="performance-footnote">Read-only results from saved records. Active days affect achievement classification and daily averages; they do not reduce the monthly target.</p>
    </template>
  </section>
</template>
