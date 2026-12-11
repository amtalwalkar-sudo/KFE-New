import { deriveFinanceAwarePerformance } from '../../domain/performance/financePerformanceAdapter.js'
import { previousRange } from '../../domain/performance/performanceEngineV2.js'

/** Finance calculation adapter for the shared, consistent Performance snapshot. */
export const FinancePerformanceService = Object.freeze({
  getOverview(snapshot, range) {
    return deriveFinanceAwarePerformance(snapshot, range, previousRange(range))
  },
})
