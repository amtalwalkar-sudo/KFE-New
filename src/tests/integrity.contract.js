import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { CANONICAL_ADMIN_STORE_MAP } from '../repositories/adminRepository.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../..')
const adminRepositorySource = fs.readFileSync(path.join(root, 'src/repositories/adminRepository.js'), 'utf8')
const performanceSource = fs.readFileSync(path.join(root, 'src/application/performance/phaseOnePerformanceService.js'), 'utf8')
const serviceWorkerSource = fs.readFileSync(path.join(root, 'public/service-worker.js'), 'utf8')

assert.equal(Object.keys(CANONICAL_ADMIN_STORE_MAP).length, 12, 'Only approved active Admin forms may be mapped.')
assert.equal(Object.prototype.hasOwnProperty.call(CANONICAL_ADMIN_STORE_MAP, 'driverCollectedData'), false)
assert.match(adminRepositorySource, /deletedAt/)
assert.match(adminRepositorySource, /record\.deleted\s*=\s*true/)
assert.doesNotMatch(adminRepositorySource, /objectStore\([^)]*\)\.delete\(id\)/)
assert.match(performanceSource, /const live\s*=/)
assert.match(performanceSource, /!row\?\.deletedAt/)
assert.match(performanceSource, /FinancePerformanceService\.getOverview/); assert.doesNotMatch(performanceSource, /deriveFinanceAwarePerformance|deriveOperatingKmForecast/)
assert.match(serviceWorkerSource, /kfe-outbox-retry/)
assert.doesNotMatch(serviceWorkerSource, /periodicsync|kfe-daily-cloud-backup/)
assert.doesNotMatch(serviceWorkerSource, /\.\/js\//)

console.log('Integrity contract passed: soft-delete history, basic Performance exclusion rules, and current PWA service-worker wiring are protected.')
