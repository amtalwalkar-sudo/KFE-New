import { CANONICAL_DB_VERSION, RETIRED_CANONICAL_STORES } from '../constants/canonicalDatabase.js'

const CANONICAL_DB_NAME = 'kanishka_kfe_canonical_db'
const CANONICAL_DB_CHANGE_EVENT = 'kfe:canonical-data-changed'
const CANONICAL_DB_CHANNEL = 'kfe-canonical-db-changes'
const CANONICAL_RESET_BARRIER_KEY = 'kfe:canonical-reset-pending'
let resetWritePermission = null

export const setCanonicalResetBarrier = resetId => {
  if (!resetId) throw new Error('A reset ID is required to enable the canonical mutation barrier.')
  if (typeof localStorage === 'undefined') throw new Error('Durable canonical mutation barrier storage is unavailable.')
  localStorage.setItem(CANONICAL_RESET_BARRIER_KEY, resetId)
}
export const getCanonicalResetBarrier = () => typeof localStorage === 'undefined' ? null : localStorage.getItem(CANONICAL_RESET_BARRIER_KEY)
export const clearCanonicalResetBarrier = resetId => {
  if (typeof localStorage === 'undefined') throw new Error('Canonical mutation barrier storage is unavailable.')
  if (localStorage.getItem(CANONICAL_RESET_BARRIER_KEY) === resetId) localStorage.removeItem(CANONICAL_RESET_BARRIER_KEY)
}
export const withCanonicalResetWritePermission = (resetId, callback) => {
  if (typeof callback !== 'function' || !resetId || typeof localStorage === 'undefined' || localStorage.getItem(CANONICAL_RESET_BARRIER_KEY) !== resetId) throw new Error('Canonical reset write permission is not authorized.')
  const previous = resetWritePermission
  resetWritePermission = resetId
  try { return callback() } finally { resetWritePermission = previous }
}

const guardCanonicalDatabase = db => new Proxy(db, {
  get(target, property) {
    if (property === 'transaction') return (storeNames, mode, options) => {
      if (mode === 'readwrite' && typeof localStorage !== 'undefined') {
        const pendingReset = localStorage.getItem(CANONICAL_RESET_BARRIER_KEY)
        if (pendingReset && resetWritePermission !== pendingReset) throw new Error(`Canonical mutation blocked while reset ${pendingReset} is pending.`)
      } else if (mode === 'readwrite' && typeof localStorage === 'undefined') {
        throw new Error('Canonical mutation blocked because reset barrier state cannot be checked.')
      }
      if (mode === undefined) return target.transaction(storeNames)
      return options === undefined ? target.transaction(storeNames, mode) : target.transaction(storeNames, mode, options)
    }
    const value = Reflect.get(target, property, target)
    return typeof value === 'function' ? value.bind(target) : value
  }
})

const dbInstances = new Map()
const initializationPromises = new Map()

let changeChannel = null
const getChangeChannel = () => {
  if (typeof BroadcastChannel === 'undefined') return null
  if (!changeChannel) changeChannel = new BroadcastChannel(CANONICAL_DB_CHANNEL)
  return changeChannel
}

export const notifyCanonicalDataChanged = ({ stores = [], reason = 'mutation' } = {}) => {
  const detail = { stores: [...new Set(stores)], reason, changedAt: new Date().toISOString() }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(CANONICAL_DB_CHANGE_EVENT, { detail }))
  getChangeChannel()?.postMessage(detail)
}

export const subscribeCanonicalDataChanges = callback => {
  if (typeof window === 'undefined') return () => {}
  // notifyCanonicalDataChanged publishes to both the same-tab DOM event and
  // BroadcastChannel. Deduplicate the echo so a single mutation cannot launch
  // two overlapping snapshot reads/recalculations in the same tab.
  const seen = new Set()
  const seenOrder = []
  const deliver = detail => {
    const payload = detail || {}
    const key = payload.changedAt ? `${payload.changedAt}:${payload.reason || ''}:${[...(payload.stores || [])].sort().join(',')}` : null
    if (key && seen.has(key)) return
    if (key) {
      seen.add(key)
      seenOrder.push(key)
      if (seenOrder.length > 128) seen.delete(seenOrder.shift())
    }
    callback(payload)
  }
  const handler = event => deliver(event.detail || {})
  window.addEventListener(CANONICAL_DB_CHANGE_EVENT, handler)
  const channel = getChangeChannel()
  const channelHandler = event => deliver(event.data || {})
  channel?.addEventListener('message', channelHandler)
  return () => {
    window.removeEventListener(CANONICAL_DB_CHANGE_EVENT, handler)
    channel?.removeEventListener('message', channelHandler)
  }
}

const createSimpleStore = (db, name, indexes = []) => {
  if (db.objectStoreNames.contains(name)) return
  const store = db.createObjectStore(name, { keyPath: 'id' })
  indexes.forEach(index => store.createIndex(index, index, { unique: false }))
}

const openDatabase = name => new Promise((resolve, reject) => {
  const request = indexedDB.open(name, CANONICAL_DB_VERSION)
  request.onupgradeneeded = e => {
    const db = e.target.result
    if (!db.objectStoreNames.contains('shifts')) { const store = db.createObjectStore('shifts', { keyPath: 'id' }); store.createIndex('shiftEndAt', 'shiftEndAt', { unique: false }) }
    if (!db.objectStoreNames.contains('fuel_logs')) { const store = db.createObjectStore('fuel_logs', { keyPath: 'id' }); store.createIndex('createdAt', 'createdAt', { unique: false }); store.createIndex('clientMutationId', 'clientMutationId', { unique: false }) }
    if (!db.objectStoreNames.contains('pending_mutations')) { const store = db.createObjectStore('pending_mutations', { keyPath: 'id' }); store.createIndex('createdAt', 'createdAt', { unique: false }); store.createIndex('status', 'status', { unique: false }) }
    if (!db.objectStoreNames.contains('trips')) { const store = db.createObjectStore('trips', { keyPath: 'id' }); store.createIndex('shiftId', 'shiftId', { unique: false }); store.createIndex('status', 'status', { unique: false }); store.createIndex('tripStartAt', 'tripStartAt', { unique: false }) }
    if (!db.objectStoreNames.contains('gps_snapshots')) { const store = db.createObjectStore('gps_snapshots', { keyPath: 'id' }); store.createIndex('entityType', 'entityType', { unique: false }); store.createIndex('entityId', 'entityId', { unique: false }); store.createIndex('capturedAt', 'capturedAt', { unique: false }) }
    if (!db.objectStoreNames.contains('locality_labels')) { const store = db.createObjectStore('locality_labels', { keyPath: 'snapshotId' }); store.createIndex('resolvedAt', 'resolvedAt', { unique: false }) }
    createSimpleStore(db, 'vehicles', ['registrationNumber', 'active']); createSimpleStore(db, 'drivers', ['status', 'name'])
    createSimpleStore(db, 'compliance_records', ['vehicleId', 'complianceType', 'validUntil']); createSimpleStore(db, 'maintenance_records', ['vehicleId', 'performedOn'])
    createSimpleStore(db, 'loans', ['status', 'startDate'])
    createSimpleStore(db, 'loan_transactions', ['loanId', 'paymentDate', 'type'])
    // Financial source/history stores are restored by schema 20 after the
    // superseded simplified-scope migration retired them. Existing recoverable
    // records arrive through supported backup migration; new records use these
    // canonical stores.
    createSimpleStore(db, 'loan_payments', ['loanId', 'paidOn'])
    createSimpleStore(db, 'prepayments', ['loanId', 'paidOn'])
    createSimpleStore(db, 'driver_targets', ['driverId', 'effectiveFrom'])
    createSimpleStore(db, 'break_even_inputs', ['effectiveFrom'])
    createSimpleStore(db, 'settlements', ['sourceId', 'sourceType', 'settledOn'])
    createSimpleStore(db, 'traffic_challans', ['vehicleId', 'effectiveDate'])
    if (!db.objectStoreNames.contains('financial_period_snapshots')) {
      const store = db.createObjectStore('financial_period_snapshots', { keyPath: 'periodKey' })
      store.createIndex('closedAt', 'closedAt', { unique: false })
    }
    createSimpleStore(db, 'form_drafts', ['formId', 'parentId', 'ownerId', 'updatedAt']); createSimpleStore(db, 'canonical_operations', ['entityType', 'createdAt']); createSimpleStore(db, 'settings', ['settingKey', 'updatedAt']); createSimpleStore(db, 'audit_history', ['entityId', 'entityType', 'action', 'createdAt'])
    if (db.objectStoreNames.contains('trips')) {
      const trips = e.target.transaction.objectStore('trips')
      if (trips.indexNames.contains('dayId')) trips.deleteIndex('dayId')
    }
    // Retired workflow stores are removed in schema v18. Their records are no
    // longer active business data and are deliberately excluded from new backups.
    for (const retiredStore of RETIRED_CANONICAL_STORES) {
      if (db.objectStoreNames.contains(retiredStore)) db.deleteObjectStore(retiredStore)
    }
    if (db.objectStoreNames.contains('admin_records')) db.deleteObjectStore('admin_records')
    if (db.objectStoreNames.contains('financial_inputs')) db.deleteObjectStore('financial_inputs')
  }
  request.onsuccess = () => {
    const dbInstance = request.result
    dbInstance.onversionchange = () => {
      dbInstance.close()
      dbInstances.delete(name)
      initializationPromises.delete(name)
    }
    resolve(dbInstance)
  }
  request.onerror = () => reject(request.error || new Error('KFE database could not be opened.'))
  request.onblocked = () => reject(new Error(`KFE database upgrade is blocked for ${name}. Close other KFE tabs and retry.`))
})
const initializeDatabase = async name => {
  if (dbInstances.has(name)) return dbInstances.get(name)
  if (initializationPromises.has(name)) return initializationPromises.get(name)
  const initializationPromise = openDatabase(name).then(db => { const dbInstance = guardCanonicalDatabase(db); dbInstances.set(name, dbInstance); return dbInstance }).finally(() => initializationPromises.delete(name))
  initializationPromises.set(name, initializationPromise)
  return initializationPromise
}
export const initializeCanonicalStorage = async () => initializeDatabase(CANONICAL_DB_NAME)
export const openCanonicalDB = initializeCanonicalStorage

export const getLastOdometer = async () => {
  const db = await initializeCanonicalStorage()
  return new Promise((resolve, reject) => {
    const request = db.transaction('shifts', 'readonly').objectStore('shifts').getAll()
    request.onsuccess = () => { const shifts = request.result || []; const completed = shifts.filter(s => s.status === 'COMPLETED').sort((a, b) => new Date(b.shiftEndAt || b.updatedAt) - new Date(a.shiftEndAt || a.updatedAt)); if (!completed.length) { resolve(0); return }
      const value = Number(completed[0].endOdometer)
      resolve(Number.isFinite(value) && value >= 0 ? value : null) }
    request.onerror = () => reject(request.error || new Error('Failed to read odometer history.'))
  })
}

export { CANONICAL_DB_NAME, CANONICAL_DB_VERSION, CANONICAL_DB_CHANGE_EVENT, CANONICAL_DB_CHANNEL }
