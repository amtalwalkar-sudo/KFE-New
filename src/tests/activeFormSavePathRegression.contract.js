import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8')
const router = read('../router/index.js')
const adminView = read('../views/AdminView.vue')
const definitions = read('../application/admin/adminFormDefinitions.js')
const adminService = read('../application/admin/adminService.js')
const adminRules = read('../application/admin/universalFormRules.js')
const adminRepo = read('../repositories/adminRepository.js')
const work = read('../views/WorkModuleView.vue')
const workForm = ['WorkContextForm.vue','WorkStartShiftForm.vue','WorkFareForm.vue','WorkCancellationForm.vue','WorkFuelForm.vue','WorkEndShiftForm.vue'].map(name => read('../components/work/' + name)).join('\n')
const workService = read('../application/work/workService.js')
const shiftStore = read('../stores/shiftTrip.js')
const shiftRepo = read('../repositories/shiftTripRepository.js')
const fuelService = read('../application/work/fuel.js')
const fuelRepo = read('../repositories/fuelRepository.js')
const performanceRepo = read('../repositories/performanceRepository.js')
const performanceService = read('../application/performance/phaseOnePerformanceService.js')
const settings = read('../views/AdminView.vue') + '\n' + read('../components/admin/BackupRestorePanel.vue')
const drafts = read('../application/forms/formDraftService.js')
const draftRepo = read('../repositories/formDraftRepository.js')

const match = (source, pattern, message) => assert.match(source, pattern, message)

// Router inventory: route-level PWA surfaces are the source of truth.
for (const [path, view] of [['/', 'WorkModuleView'], ['/timeline', 'ActivityTimelineView'], ['/performance', 'PerformanceView'], ['/admin', 'AdminView']]) {
  assert.match(router, new RegExp('path:\\s*[\'"]' + path.replace('/', '\\/') + '[\'"][^}]*component:\\s*' + view), 'Missing active route ' + path + ' -> ' + view)
}
assert.doesNotMatch(router, /VehicleModuleRole|MaintenanceModuleRole|LoanModuleRole|ComplianceModuleView|AuthoritativeRecordFormRole/, 'Legacy module forms must not silently become active routes')

// Admin matrix: each declared source form must be present and flow through validation into its canonical store.
const adminKeys = ['businessSetup','vehicle','driver','compliance','maintenance','loan']
for (const key of adminKeys) {
  assert.match(definitions, new RegExp('^\\s*' + key + '\\s*:', 'm'), 'Missing Admin form definition ' + key)
}
match(adminView, /AdminService\.save\(selected\.value,payload,id\)/, 'Admin save must include selected form and edit identity')
match(adminService, /validateAdminForm\(definitionFor\(formKey\),values,context\)/, 'AdminService must validate before persistence')
match(adminService, /AdminRepository\.save\(formKey,result\.values,existingId\)/, 'AdminService must persist normalized values')
match(adminRules, /rejectUnknownFields:true/, 'Admin validation must reject unknown fields')
match(adminRepo, /writeMutationAndAudit|pending_mutations/, 'Admin persistence must preserve mutation history')
match(adminRepo, /objectStore\(storeName\)\.put\(record\)/, 'Admin persistence must write the canonical store')

// Work form families: transitions and writes must converge on the canonical trip/shift/fuel repositories.
match(work, /await store\.startShift\(startOdo\.value,/, 'Start Shift must use the shift store')
match(shiftStore, /const startShift = async/, 'Shift store must own Start Shift')
match(workService, /async startShift\(data\)[\s\S]*ShiftTripRepository\.createShift/, 'Start Shift must reach shift repository')
match(work, /await store\.saveTripDetails\(details, operationId\)/, 'Trip details must update the existing trip')
match(workService, /async saveTripDetails\(data, operationId = ''\)[\s\S]*ShiftTripRepository\.saveTripDetails/, 'Trip update must reach canonical trip repository')
match(shiftRepo, /const next = applyTripDetails\(record, data, now\); trips\.put\(next\); saveMutation\(mutations, audit, next\.id, 'TRIP', 'UPDATE', next, now\)/, 'Trip details repository must persist and audit the domain-returned canonical record, not the stale pre-update object.')
assert.equal((shiftRepo.match(/Shift not found for Trip/g) || []).length, 2, 'Trip completion/cancellation and Trip detail writes must abort atomically if the linked Shift is missing, rather than saving an orphaned or unprojected Trip.')
match(work, /await store\.cancelTrip\(\{/, 'Cancellation must use canonical lifecycle')
match(shiftStore, /const cancelTrip = async/, 'Cancellation must be store-owned')
match(work, /WorkService\.recordFuel\(\{/, 'Fuel form must use WorkService')
match(fuelService, /FuelRepository\.create\(\{ \.\.\.validation/, 'Fuel save must use validated repository input')
match(fuelRepo, /objectStore\('fuel_logs'\)|objectStore\(\s*'fuel_logs'\s*\)/, 'Fuel must persist to fuel_logs')
match(work, /await store\.endShift\(\{/, 'End Shift must use shift store')
match(shiftRepo, /completeShift/, 'End Shift must persist through shift repository')
assert.doesNotMatch(workForm, /Additional shift toll|Additional shift parking|Trip fares not entered|Shift review/, 'End Shift must not present revenue/toll/parking reconciliation.')

// Calculation consumers must read canonical snapshots instead of making UI-owned financial values authoritative.
match(performanceRepo, /'shifts', 'trips', 'fuel_logs', 'settings', 'vehicles', 'drivers'/, 'Performance must use one snapshot containing operational and approved financial source facts')
match(performanceRepo, /settingKey === 'businessSetup'/, 'Business start boundary must be read from saved setup')
match(performanceService, /PerformanceRepository\.getSnapshot\(\)/, 'Basic Performance must read saved canonical records')
match(performanceService, /calculateFuelPeriodSummary/, 'Basic Performance must use recorded fuel facts')
match(performanceService, /FinancePerformanceService\.getOverview/); assert.doesNotMatch(performanceService, /deriveFinanceAwarePerformance/)
match(settings, /BackupService\.createBackup\(\)/, 'Phone backup must use BackupService')
match(settings, /BackupService\.restoreBackup\(pendingRestore\.value\.backup\)/, 'Restore must use BackupService')
match(settings, /BackupService\.resetData\(\)/, 'Data reset must use BackupService')

// Draft storage must remain separate from canonical operational records and enforce commit/discard clearing.
match(drafts, /FormDraftRepository\.(get|save|clear)/, 'Shared draft service must delegate to the draft repository')
match(draftRepo, /objectStore\(['"]form_drafts['"]\)/, 'Shared drafts must use dedicated IndexedDB store')
match(drafts, /committed|confirmedDiscard/, 'Draft clear must require a commit or explicit discard')

console.log('PWA form save-path matrix regression contract: PASS')
