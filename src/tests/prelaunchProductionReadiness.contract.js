import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const admin = read('src/views/AdminView.vue')
const app = read('src/App.vue')
const adminForms = read('src/application/admin/adminFormDefinitions.js')
const adminNavigation = read('src/presentation/admin/adminNavigation.js')
const loanPanel = read('src/components/admin/LoanManagementPanel.vue')
const backupPanel = read('src/components/admin/BackupRestorePanel.vue')

assert.match(adminNavigation, /Driver Monthly Target/); assert.match(adminNavigation, /Breakeven Planning/); assert.match(adminNavigation, /Loan/); assert.match(loanPanel, /Prepayment · Reduce tenure/); assert.doesNotMatch(admin, /\{\{\s*record\.id\s*\}\}/)
assert.match(admin, /BackupRestorePanel/, 'Backup and restore must remain user-accessible')
assert.doesNotMatch(app, /FirstRunSetupView/, 'Retired onboarding screen must not return to the active app shell.')
assert.match(adminForms, /businessStartDate/, 'The basic Admin form must capture the business start date')
assert.match(backupPanel, /Create backup/, 'Local phone backup must remain user-accessible')
assert.match(backupPanel, /Restore from phone/, 'Local phone restore must remain user-accessible')
assert.doesNotMatch(backupPanel, /navigator\.onLine|registerNetworkCallback|setInterval\(/i)
console.log('Prelaunch readiness contract: basic setup and recovery only')
