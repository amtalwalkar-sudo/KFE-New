import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = path => fs.readFileSync(path, 'utf8')
const exists = path => assert.ok(fs.existsSync(path), `Missing in-scope path: ${path}`)
const work = read('src/views/WorkModuleView.vue')
const timeline = read('src/views/ActivityTimelineView.vue')
const performance = read('src/views/PerformanceView.vue')
const admin = read('src/views/AdminView.vue')
const timelineRead = read('src/application/timeline/activityTimelineReadService.js')
const locationService = read('src/application/location/eventLocationService.js')
const locationNames = read('src/infrastructure/location/localityResolutionAdapter.js')
const locationNamePort = read('src/application/location/locationNameService.js')
const businessRules = read('KFE_BUSINESS_RULES_REGISTER.md')
const architecture = read('docs/KFE-ARCHITECTURE-CONTRACT.md')

for (const path of [
  'src/application/work/workService.js',
  'src/application/timeline/activityTimelineReadService.js',
  'src/application/performance/phaseOnePerformanceService.js',
  'src/application/performance/financePerformanceService.js',
  'src/application/admin/adminService.js',
  'src/repositories/shiftTripRepository.js',
  'src/repositories/fuelRepository.js',
  'src/repositories/locationRepository.js',
  'src/domain/work/tripLifecycle.js',
  'src/infrastructure/android/nativeCanonicalWork.js',
  'android/app/src/main/java/com/kanishka/pwa/KfeTripBoundaryLocationPlugin.java',
]) exists(path)

assert.match(work, /WorkService/)
assert.match(timeline, /ActivityTimelineReadService/)
assert.match(performance, /PhaseOnePerformanceService/)
assert.match(performance, /Operating Breakeven/)
assert.match(performance, /Full-Cost Breakeven/)
assert.match(performance, /Driver Monthly Target/)
assert.match(admin, /AdminService/)
assert.match(businessRules, /Operating Breakeven/)\nassert.match(businessRules, /Full-Cost Breakeven/)
assert.match(businessRules, /PICKUP_START/)
assert.match(businessRules, /within the latest seven days/)
assert.match(architecture, /Capacitor\/native boundary/)
assert.match(architecture, /Financial calculation boundary/)
for (const [name, source] of [['Work', work], ['Timeline', timeline], ['Performance', performance], ['Admin', admin]]) {
  assert.doesNotMatch(source, /indexedDB|objectStore\s*\(/, `${name} view must not own persistence`)
}
assert.match(admin, /AdminService/, 'Admin source forms must use the canonical Admin application service.')
assert.match(performance, /Operating Breakeven|Operating breakeven/, 'Performance must expose Operating Breakeven.')\nassert.match(performance, /Full-Cost Breakeven|Full-Cost breakeven/, 'Performance must expose Full-Cost Breakeven.')\nassert.match(performance, /Driver Target|Driver target/, 'Performance must expose the approved Driver Target.')

assert.match(timelineRead, /LocalityRepository\.forSnapshotIds/)
assert.doesNotMatch(timelineRead, /resolveLocationName|fetch\s*\(|reverseGeocod/)
assert.match(timeline, /@touchstart\.passive="onTouchStart"/)
assert.match(timeline, /@touchend\.passive="onTouchEnd"/)
assert.match(timeline, /EventLocalityService\.resolveSnapshots\(snapshots\)/)
assert.match(timeline, /EventLocationService\.allSnapshots\(\)/, 'Manual Timeline locality refresh must include every event snapshot in the eligible seven-day window, not only the visible period.')
assert.match(timeline, /refreshLocationNames/)
assert.doesNotMatch(timelineRead, /isOnline|navigator\.onLine/, 'Timeline reads must not poll connectivity; locality provider checks are explicit-refresh only.')
assert.doesNotMatch(timeline, /navigator\.onLine/, 'Timeline presentation must use the platform adapter rather than reading browser connectivity directly.')
assert.match(locationService, /const RIDE_EVENTS = new Set\(\['PICKUP_START', 'TRIP_CANCELLED', 'TRIP_START', 'TRIP_END'\]\)/)
assert.doesNotMatch(locationService, /EventLocalityService|resolveSnapshot|resolveNativeSnapshotAfterCapture|setTimeout|setInterval/,
  'GPS capture must not trigger locality resolution or poll for a native snapshot')
assert.doesNotMatch(locationNames, /RETRY_SCHEDULED/, 'locality lookup must not claim an automatic retry is scheduled')
assert.doesNotMatch(locationNamePort, /fetch\s*\(|localStorage|navigator\.geolocation/, 'application locality port must not own network, cache, or GPS acquisition')
assert.doesNotMatch(locationNames, /localStorage|CACHE_KEY|slice\(0,500\)/, 'locality persistence is owned by the permanent PWA IndexedDB repository')
assert.match(performance, /overview\.incomeAfterFuel/)
assert.match(performance, /overview\.fuelCostPerKm/)
assert.match(timeline, /snapshot\.fuelSummary/)
console.log('KFE in-scope application-flow ownership contract: PASS')
