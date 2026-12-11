import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8')
const work = read('../views/WorkModuleView.vue')
const workForm = read('../components/work/WorkContextForm.vue')
const shiftStore = read('../stores/shiftTrip.js')
const workService = read('../application/work/workService.js')
const workRepo = read('../repositories/shiftTripRepository.js')
const fuelService = read('../application/work/fuel.js')
const fuelRepo = read('../repositories/fuelRepository.js')
const fuelForm = read('../components/work/WorkFuelForm.vue')
const adminService = read('../application/admin/adminService.js')
const adminRepo = read('../repositories/adminRepository.js')
const adminForm = read('../components/admin/AdminSourceForm.vue')
const definitions = read('../application/admin/adminFormDefinitions.js')
const performanceRepo = read('../repositories/performanceRepository.js')
const performance = read('../application/performance/phaseOnePerformanceService.js')
const endShift = read('../application/work/endShift.js')

const assertHas = (source, pattern, message) => assert.match(source, pattern, message)

assertHas(work, /await store\.startShift\(startOdo\.value,/, 'Start Shift form must commit through the shift store')
assertHas(shiftStore, /const startShift = async/, 'Shift store must own Start Shift state transition')
assertHas(workService, /async startShift\(data\)[\s\S]*ShiftTripRepository\.createShift/, 'Start Shift must persist through WorkService to the canonical shift repository')
assertHas(workRepo, /createShift\(data\)/, 'Shift repository must own canonical shift persistence')

assertHas(work, /await store\.saveTripDetails\(details, operationId\)/, 'Fare save must commit through the shift store')
assertHas(workService, /async saveTripDetails\(data, operationId = ''\)[\s\S]*ShiftTripRepository\.saveTripDetails/, 'Fare/trip correction must reach the canonical trip repository')
assertHas(work, /fareDetailsSkipped: fare\.value === ''/, 'Fare skip must be an explicit persisted terminal flag')
assertHas(work, /await store\.saveTripDetails\(\{ id: pendingFare\.value\.id, fareDetailsSkipped: true \}\)/, 'Skip must update the exact completed trip and not create a blank record')
assertHas(work, /function openCancel\(\)/, 'Cancellation form must have an explicit open path')
assertHas(work, /await store\.cancelTrip\(\{/, 'Cancellation must commit through the shift store')
assertHas(shiftStore, /const cancelTrip = async/, 'Cancellation transition must be store-owned')
assertHas(workRepo, /async cancelTrip\(data\)/, 'Cancellation must persist through the canonical trip repository')

assertHas(work, /WorkService\.recordFuel\(\{/, 'Fuel form must commit through the Work application service')
assertHas(fuelService, /FuelRepository\.create\(\{ \.\.\.validation/, 'Fuel entry must persist the validated record in the canonical fuel repository')
assertHas(fuelRepo, /tx\.objectStore\('fuel_logs'\)/, 'Fuel persistence must target fuel_logs')
assertHas(fuelForm, /class="work-fuel-form[^"]*"[^>]*@submit\.prevent/, 'Fuel must use the Work-owned native submit surface')

assertHas(work, /await store\.endShift\(\{/, 'End Shift form must commit through the shift store')
assertHas(endShift, /await ShiftTripRepository\.completeShift\(/, 'End Shift must persist through the canonical shift repository')
assertHas(work, /function cancelEnd\(\)/, 'End Shift must have an explicit cancel path')
assertHas(work, /endOpen\.value = false/, 'End Shift cancellation must close the form without committing')

assert.ok(adminForm.includes('@submit.prevent="submitForm"') && adminForm.includes("emit('submit', collect())"), 'Admin form must await pending draft writes and submit the complete draft through its event')
assertHas(adminService, /async save\(formKey,values,existingId=null/, 'Admin save must be application-owned')
assertHas(adminRepo, /objectStore\(storeName\)\.put\(record\)/, 'Admin save must persist to the selected canonical store')
assertHas(adminRepo, /pending_mutations.*audit_history/, 'Admin save must atomically couple mutation and audit records')
for (const key of ['businessSetup','vehicle','driver','compliance','maintenance','loan']) {
  assertHas(definitions, new RegExp('^\\s*'+key+'\\s*:', 'm'), 'Missing Admin form definition: '+key)
}

assertHas(performanceRepo, /'shifts', 'trips', 'fuel_logs', 'settings', 'vehicles', 'drivers'/, 'Performance must read the operational and approved financial facts in one snapshot')
assertHas(performanceRepo, /filter\(record => record\?\.settingKey === 'businessSetup' && !record\?\.deletedAt/, 'Business boundary must ignore deleted settings')
assertHas(performanceRepo, /sort\(\(a, b\) => String\(b\.updatedAt/, 'Business boundary must use the latest saved setting')
for (const store of ['maintenance_records','loans','loan_payments','prepayments','driver_targets','break_even_inputs','settlements','financial_period_snapshots','traffic_challans']) assert.ok(performanceRepo.includes(`'${store}'`), `Performance snapshot must include ${store}`)
assertHas(performance, /PerformanceRepository\.getSnapshot\(\)/, 'Basic Performance must read saved canonical records')
assertHas(performance, /calculateFuelPeriodSummary/, 'Basic Performance must summarize recorded fuel')
assert.match(performance, /FinancePerformanceService\.getOverview/); assert.doesNotMatch(performance, /deriveFinanceAwarePerformance/)

assert.ok(work.includes("if (action === 'back-start') { startOpen.value = false; return }"), 'Start Shift back/cancel must not submit')
assert.ok(work.includes("if (action === 'back-cancel') { cancelOpen.value = false; return }"), 'Cancellation back/cancel must not submit')
assert.ok(work.includes("if (action === 'close-fuel') { fuelOpen.value = false; return }"), 'Fuel close/cancel must not submit')
assert.ok(adminForm.includes('@click="cancelForm"') && adminForm.includes('async function cancelForm()') && adminForm.includes("emit('cancel')"), 'Admin cancel must confirm discard when applicable and emit cancel instead of submitting')

for (const source of [adminRepo, workRepo, fuelRepo]) {
  assertHas(source, /pending_mutations/, 'Canonical writes must create pending mutation records')
  assertHas(source, /audit_history/, 'Canonical writes must create audit history')
  assertHas(source, /readwrite/, 'Canonical writes must use readwrite transactions')
}

console.log('Form Integrity E2E Contract: PASS')
console.log(JSON.stringify({
  chains: ['Work Start Shift','Trip Fare/Skip','Cancellation','Fuel','End Shift','Admin Source Records'],
  persistence: 'canonical IndexedDB + mutation/audit coupling',
  downstream: 'Performance summaries from one consistent saved operational and financial snapshot',
  status: 'source-level end-to-end wiring verified'
}))
