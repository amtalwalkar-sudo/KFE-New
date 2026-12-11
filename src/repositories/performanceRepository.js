import { initializeCanonicalStorage } from '../utils/indexedDB.js'

const PERFORMANCE_STORES = Object.freeze([
  'shifts', 'trips', 'fuel_logs', 'settings', 'vehicles', 'drivers',
  'compliance_records', 'maintenance_records', 'loans', 'loan_transactions',
  'loan_payments', 'prepayments', 'driver_targets', 'break_even_inputs',
  'settlements', 'financial_period_snapshots', 'traffic_challans',
])

const readSnapshot = async () => {
  const db = await initializeCanonicalStorage()
  return new Promise((resolve, reject) => {
    const tx = db.transaction([...PERFORMANCE_STORES], 'readonly')
    const result = {}
    for (const storeName of PERFORMANCE_STORES) {
      const request = tx.objectStore(storeName).getAll()
      request.onsuccess = () => { result[storeName] = request.result || [] }
      request.onerror = () => {
        try { tx.abort() } catch (_) {}
        reject(request.error || new Error(`${storeName} query failed.`))
      }
    }
    tx.oncomplete = () => resolve(result)
    tx.onerror = () => reject(tx.error || new Error('Performance snapshot transaction failed.'))
    tx.onabort = () => reject(tx.error || new Error('Performance snapshot transaction aborted.'))
  })
}

export const PerformanceRepository = {
  async getSnapshot() {
    const data = await readSnapshot()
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
    }
  }
}
