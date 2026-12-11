import { initializeCanonicalStorage } from '../utils/indexedDB.js'

const PERFORMANCE_STORES = Object.freeze([
  'shifts', 'trips', 'fuel_logs', 'settings', 'vehicles', 'drivers',
  'compliance_records', 'maintenance_records', 'loans', 'loan_transactions',
  'loan_payments', 'prepayments', 'driver_targets', 'break_even_inputs',
  'settlements', 'financial_period_snapshots', 'traffic_challans',
])

const readSnapshot = async () => {
  const db = await initializeCanonicalStorage()
  const asOf = new Date().toISOString()
  return new Promise((resolve, reject) => {
    const tx = db.transaction([...PERFORMANCE_STORES], 'readonly')
    const data = {}
    const readEvidence = {}
    for (const storeName of PERFORMANCE_STORES) {
      let request
      try {
        request = tx.objectStore(storeName).getAll()
      } catch (error) {
        data[storeName] = []
        readEvidence[storeName] = { status: 'UNAVAILABLE', reason: error?.message || 'SOURCE_STORE_UNAVAILABLE' }
        continue
      }
      request.onsuccess = () => {
        data[storeName] = request.result || []
        readEvidence[storeName] = { status: 'AUTHORITATIVE', reason: null }
      }
      request.onerror = event => {
        // Prevent one source read from aborting the shared readonly snapshot.
        // Each component retains its own failure reason; successful reads still
        // belong to the same IndexedDB transaction snapshot.
        event.preventDefault()
        event.stopPropagation()
        data[storeName] = []
        readEvidence[storeName] = { status: 'UNAVAILABLE', reason: request.error?.message || 'SOURCE_READ_FAILED' }
      }
    }
    tx.oncomplete = () => resolve({ data, readEvidence, asOf })
    tx.onerror = () => reject(tx.error || new Error('Performance snapshot transaction failed.'))
    tx.onabort = () => reject(tx.error || new Error('Performance snapshot transaction aborted.'))
  })
}

export const PerformanceRepository = {
  async getSnapshot() {
    const { data, readEvidence, asOf } = await readSnapshot()
    const businessSetup = (data.settings || [])
      .filter(record => record?.settingKey === 'businessSetup' && !record?.deletedAt && record?.deleted !== true)
      .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))[0]?.values || null
    return {
      shifts: data.shifts, trips: data.trips, fuelLogs: data.fuel_logs, businessSetup,
      vehicles: data.vehicles, drivers: data.drivers, compliance: data.compliance_records,
      maintenance: data.maintenance_records, loans: data.loans, loanTransactions: data.loan_transactions,
      loanPayments: data.loan_payments, prepayments: data.prepayments,
      driverTargets: data.driver_targets, breakEvenInputs: data.break_even_inputs,
      settlements: data.settlements, financialPeriodSnapshots: data.financial_period_snapshots,
      trafficChallans: data.traffic_challans,
      readEvidence,
      asOf,
    }
  }
}
