import assert from 'node:assert/strict'
import fs from 'node:fs'
import { BACKUP_FORMAT, BACKUP_FORMAT_VERSION, CANONICAL_BACKUP_STORES, BackupService } from '../application/backup/backupService.js'
import { mergeCanonicalBackupSnapshot } from '../repositories/backupRepository.js'
import { CANONICAL_DB_VERSION } from '../constants/canonicalDatabase.js'
const emptyStores = Object.fromEntries(CANONICAL_BACKUP_STORES.map(store => [store, []]))
const emptyCounts = Object.fromEntries(CANONICAL_BACKUP_STORES.map(store => [store, 0]))
const valid = { format: BACKUP_FORMAT, formatVersion: BACKUP_FORMAT_VERSION, source: { dbName: 'kanishka_kfe_canonical_db', dbVersion: CANONICAL_DB_VERSION }, exportedAt: '2026-09-16T00:00:00.000Z', stores: emptyStores }
const backupSource = fs.readFileSync('src/application/backup/backupService.js', 'utf8'); assert.match(backupSource, /dbVersion: CANONICAL_DB_VERSION/, 'New backups identify the current canonical IndexedDB schema.'); assert.match(backupSource, /formatVersion === 5 \? \[13, 15, 16, 17\]/, 'Format 5 backups retain their supported source schemas.'); assert.match(backupSource, /formatVersion === 8/, 'Format 8 backups must match the current schema version.'); assert.match(fs.readFileSync('src/constants/canonicalDatabase.js', 'utf8'), /CANONICAL_DB_VERSION = 20/); assert.match(backupSource, /readAllNativeWorkRecords\('GPS_SNAPSHOT'\)/, 'Native GPS history must be exported completely using pagination.');
assert.match(backupSource, /if \(platform !== 'android' \|\| !nativeAvailable\) \{\s*throw new Error\('Android canonical SQLite is unavailable/, 'Android backup and restore must fail closed rather than silently omit native-only Work and GPS records.')
assert.match(backupSource, /if \(platform === 'web'\)/, 'Browser-only PWA backups must remain independent of native SQLite.'); assert.match(backupSource, /\['gps_snapshots', 'GPS_SNAPSHOT'\]/, 'GPS snapshots must be restored to native canonical storage.');
assert.equal(CANONICAL_BACKUP_STORES.length, 21); assert.equal(CANONICAL_BACKUP_STORES.includes('driver_collected_data'), false); assert.equal(CANONICAL_BACKUP_STORES.includes('locality_labels'), true); assert.deepEqual(BackupService.getBackupSummary(valid), { exportedAt: valid.exportedAt, totalRecords: 0, counts: emptyCounts }); assert.deepEqual(BackupService.validateBackup(valid), valid)
const currentSchema = { ...valid, source: { ...valid.source, dbVersion: CANONICAL_DB_VERSION } }; assert.deepEqual(BackupService.validateBackup(currentSchema), currentSchema)
const withRecord = structuredClone(valid); withRecord.stores.vehicles = [{ id: 'vehicle-1', registrationNumber: 'TEST-01' }]; assert.equal(BackupService.getBackupSummary(withRecord).totalRecords, 1)
assert.throws(() => BackupService.validateBackup({ ...valid, format: 'OTHER' }), /Unsupported KFE backup format/); assert.throws(() => BackupService.validateBackup({ ...valid, formatVersion: 9 }), /Unsupported backup format version/); assert.throws(() => BackupService.validateBackup({ ...valid, stores: { ...emptyStores, unknown: [] } }), /store set does not exactly match/)
const missingStore = structuredClone(emptyStores); delete missingStore.settings; assert.throws(() => BackupService.validateBackup({ ...valid, stores: missingStore }), /store set does not exactly match/)
const duplicate = structuredClone(valid); duplicate.stores.vehicles = [{ id: 'x' }, { id: 'x' }]; assert.throws(() => BackupService.validateBackup(duplicate), /duplicate id/)
const badId = structuredClone(valid); badId.stores.vehicles = [{ id: '' }]; assert.throws(() => BackupService.validateBackup(badId), /invalid record/)
const legacyV4Names = ['financial_period_snapshots','settlements','shifts','fuel_logs','odoGaps','pending_mutations','days','trips','gps_snapshots','movement_artifacts','vehicles','drivers','compliance_records','maintenance_records','loans','loan_payments','prepayments','driver_targets','break_even_inputs','settings','audit_history']
const oldV4Stores = Object.fromEntries(legacyV4Names.map(name => [name, []]))
const oldV4 = { ...valid, formatVersion: 4, source: { ...valid.source, dbVersion: 16 }, stores: oldV4Stores }
const migratedV4 = BackupService.validateBackup(oldV4)
assert.equal(migratedV4.formatVersion, BACKUP_FORMAT_VERSION, 'older v4 backups migrate to the current active store set')
for (const retired of ['days','odoGaps','movement_artifacts','driver_collected_data','admin_records','financial_inputs']) assert.equal(retired in migratedV4.stores, false, retired + ' must be discarded during backup migration')
for (const active of ['loan_transactions','financial_period_snapshots','settlements','loan_payments','prepayments','driver_targets','break_even_inputs','traffic_challans']) assert.ok(active in migratedV4.stores, active + ' must be preserved or initialized during backup migration')
const oldV5Stores = { ...oldV4Stores, locality_labels: [], shifts: [{ id: 'active-shift', status: 'COMPLETED' }], loan_payments: [{ id: 'retired-payment', amount: 999 }] }
const oldV5 = { ...valid, formatVersion: 5, source: { ...valid.source, dbVersion: 17 }, stores: oldV5Stores }
const migratedV5 = BackupService.validateBackup(oldV5)
assert.equal(migratedV5.formatVersion, BACKUP_FORMAT_VERSION, 'format 5 migrates to current format 8')
assert.deepEqual(migratedV5.stores.shifts, oldV5Stores.shifts, 'In-scope canonical records survive legacy backup migration.')
assert.deepEqual(migratedV5.stores.loan_payments, oldV5Stores.loan_payments, 'Recoverable legacy finance source records must survive backup migration.')
assert.deepEqual(migratedV5.stores.loan_transactions, [], 'Older backups without canonical loan transaction history must initialize it empty.')

assert.equal(typeof BackupService.serializeBackup(withRecord), 'string'); assert.deepEqual(BackupService.validateBackup(BackupService.serializeBackup(withRecord)), withRecord)

const currentMergeSnapshot = structuredClone(emptyStores)
currentMergeSnapshot.shifts = [
  { id: 'shift-current', status: 'ACTIVE', updatedAt: '2026-10-20T10:00:00.000Z' },
  { id: 'shift-conflict', status: 'ACTIVE', revenue: 75, updatedAt: '2026-10-20T11:00:00.000Z' },
]
const importedMergeSnapshot = structuredClone(emptyStores)
currentMergeSnapshot.gps_snapshots = [{ id: 'gps-current', entityType: 'TRIP', entityId: 'trip-current', eventType: 'PICKUP_START' }]
currentMergeSnapshot.locality_labels = [{ id: 'gps-current', snapshotId: 'gps-current', placeName: 'Permanently saved locality' }]
importedMergeSnapshot.gps_snapshots = [{ id: 'gps-imported', entityType: 'TRIP', entityId: 'trip-imported', eventType: 'TRIP_END' }]
importedMergeSnapshot.locality_labels = [{ id: 'gps-imported', snapshotId: 'gps-imported', placeName: 'Restored locality' }]
importedMergeSnapshot.shifts = [
  { id: 'shift-current', status: 'ACTIVE', updatedAt: '2026-10-20T10:00:00.000Z' },
  { id: 'shift-conflict', status: 'COMPLETED', revenue: 500, updatedAt: '2026-10-19T11:00:00.000Z' },
  { id: 'shift-from-backup', status: 'COMPLETED', revenue: 120, updatedAt: '2026-10-19T09:00:00.000Z' },
]
importedMergeSnapshot.trips = [{ id: 'trip-from-backup', shiftId: 'shift-from-backup', status: 'COMPLETED', revenue: 120 }]
const mergedBackup = mergeCanonicalBackupSnapshot(currentMergeSnapshot, importedMergeSnapshot, { sourceExportedAt: valid.exportedAt })
assert.equal(mergedBackup.snapshot.shifts.find(record => record.id === 'shift-conflict').status, 'ACTIVE', 'restore must not replace an existing same-ID record with older/conflicting backup data')
assert.ok(mergedBackup.snapshot.shifts.some(record => record.id === 'shift-from-backup'), 'restore must add backup-only records')
assert.ok(mergedBackup.snapshot.trips.some(record => record.id === 'trip-from-backup'), 'restore must merge related trip history')
assert.equal(mergedBackup.snapshot.gps_snapshots.length, 2, 'backup merge must retain both current and imported GPS evidence')
assert.equal(mergedBackup.snapshot.locality_labels.find(record => record.id === 'gps-imported').placeName, 'Restored locality', 'permanent PWA locality labels must survive backup merge')
assert.equal(mergedBackup.conflicts, 1)
assert.equal(mergedBackup.archivedConflicts, 1)
assert.ok(mergedBackup.snapshot.audit_history.some(record => record.action === 'RESTORE_CONFLICT_ARCHIVE' && record.entityId === 'shift-conflict' && record.payload.status === 'COMPLETED'), 'conflicting backup payload must remain recoverable in durable audit history')
const repeatedMerge = mergeCanonicalBackupSnapshot(mergedBackup.snapshot, importedMergeSnapshot, { sourceExportedAt: valid.exportedAt })
assert.equal(repeatedMerge.added, 0, 'repeating the same restore must not duplicate imported records or conflict archives')
assert.equal(repeatedMerge.snapshot.audit_history.filter(record => record.action === 'RESTORE_CONFLICT_ARCHIVE').length, 1, 'repeated restore must dedupe conflict archive records')

const PRE_FA4_BACKUP_STORES = ['shifts','fuel_logs','odoGaps','pending_mutations','days','trips','gps_snapshots','movement_artifacts','vehicles','drivers','compliance_records','maintenance_records','loans','loan_payments','prepayments','driver_targets','break_even_inputs','settings','audit_history']
const legacyV1Stores = Object.fromEntries([...PRE_FA4_BACKUP_STORES.filter(store => store !== 'audit_history').slice(0, 11).map(store => [store, []]), ['driver_collected_data', []], ...PRE_FA4_BACKUP_STORES.filter(store => store !== 'audit_history').slice(11).map(store => [store, []])])
const legacyV1 = { format: BACKUP_FORMAT, formatVersion: 1, source: { dbName: 'kanishka_kfe_canonical_db', dbVersion: 8 }, exportedAt: valid.exportedAt, stores: legacyV1Stores }; const migratedV1 = BackupService.validateBackup(legacyV1); assert.equal(migratedV1.formatVersion, BACKUP_FORMAT_VERSION); assert.equal(migratedV1.source.dbVersion, CANONICAL_DB_VERSION); assert.equal('driver_collected_data' in migratedV1.stores, false); assert.deepEqual(migratedV1.stores.audit_history, [])
const legacyV2Stores = Object.fromEntries([...PRE_FA4_BACKUP_STORES.map(store => [store, []]), ['driver_collected_data', []]]); const legacyV2Backup = { format: BACKUP_FORMAT, formatVersion: 2, source: { dbName: 'kanishka_kfe_canonical_db', dbVersion: 9 }, exportedAt: valid.exportedAt, stores: legacyV2Stores }; const migratedV2 = BackupService.validateBackup(legacyV2Backup); assert.equal(migratedV2.formatVersion, BACKUP_FORMAT_VERSION); assert.equal(migratedV2.source.dbVersion, CANONICAL_DB_VERSION); assert.equal('driver_collected_data' in migratedV2.stores, false)
assert.throws(() => BackupService.validateBackup({ ...valid, source: { dbName: 'kanishka_kfe_canonical_db', dbVersion: 9 } }), /supported canonical KFE database version/)

const restoreRepositorySource = fs.readFileSync('src/repositories/backupRepository.js', 'utf8')
const restoreMethodSource = restoreRepositorySource.slice(restoreRepositorySource.indexOf('async restoreCanonicalSnapshot'), restoreRepositorySource.indexOf('async resetCanonicalData'))
assert.match(restoreMethodSource, /db\.transaction\(stores, 'readwrite'\)/, 'Restore merge must be atomic across canonical stores')
assert.match(restoreMethodSource, /tx\.objectStore\(storeName\)\.getAll\(\)/, 'Restore must compare the backup with current records inside the transaction')
assert.match(restoreMethodSource, /mergeCanonicalBackupSnapshot\(authoritativeSnapshot, snapshot/, 'Restore must merge authoritative native records, current browser records, and imported backup data without replacement')
assert.match(restoreMethodSource, /store\.add\(structuredClone\(record\)\)/, 'Restore only adds records after merge decisions')
assert.doesNotMatch(restoreMethodSource, /store\.clear\(/, 'Restore must never blindly clear current canonical records')
assert.match(backupSource, /restoreCanonicalSnapshot\(backup\.stores, \{[\s\S]*authoritativeRecords: afterNative/)
assert.match(backupSource, /saveLocalBackup\(await createBackup\(\)\)/, 'Local recovery checkpoint after restore must contain merged current + backup data')
assert.match(fs.readFileSync('src/components/admin/BackupRestorePanel.vue', 'utf8'), /Current records were preserved/, 'Restore status must explain the loss-protecting merge policy')
assert.doesNotMatch(fs.readFileSync('src/components/admin/BackupRestorePanel.vue', 'utf8'), /This replaces the current KFE dataset/, 'Restore confirmation must not claim that current records are replaced.')

const backupFileAdapterSource = fs.readFileSync('src/infrastructure/backup/backupFileAdapter.js', 'utf8'); assert.match(backupFileAdapterSource, /setTimeout\(\(\) => URL\.revokeObjectURL\(url\), 1000\)/, 'Blob URL revocation is deferred so mobile browsers can start the backup download.');
const nativeBackupPluginSource = fs.readFileSync('android/app/src/main/java/com/kanishka/pwa/KfeBackupFilePlugin.java', 'utf8'); assert.match(nativeBackupPluginSource, /Intent\.ACTION_CREATE_DOCUMENT/, 'Android export opens a system save-file picker instead of relying on WebView blob downloads.'); assert.match(nativeBackupPluginSource, /openOutputStream\(destination, "wt"\)/, 'Android export writes the JSON bytes to the user-selected destination.'); assert.match(fs.readFileSync('android/app/src/main/java/com/kanishka/pwa/MainActivity.java', 'utf8'), /registerPlugin\(KfeBackupFilePlugin\.class\)/, 'Native backup file plugin is registered in MainActivity.');
assert.match(nativeBackupPluginSource, /Intent\.ACTION_OPEN_DOCUMENT/, 'Android restore opens the system document picker so JSON files can be selected from phone storage.'); assert.match(nativeBackupPluginSource, /openInputStream\(source\)/, 'Android restore reads the selected document through ContentResolver.'); assert.match(backupFileAdapterSource, /NativeBackupFile\.open\(\)/, 'Native restore routes file selection through the Android document picker.');
assert.match(backupSource, /mergeBackupWorkIntoNative\(backup, beforeNative\)/, 'Restore imports missing SHIFT/TRIP records into SQLite before updating the browser mirror.'); assert.match(backupSource, /CanonicalWorkBoundary\.restoreRecord\(\{ operationId, entityType, record \}\)/, 'Native restore uses the dedicated insert-only restore command and never overwrites an existing same-ID SQLite record.'); assert.match(backupSource, /WorkRuntimePorts\.canonicalWork\.getOperation\(operationId\)/, 'Native restore verifies uncertain commits by durable operation ID before retry.'); assert.match(backupSource, /authoritativeRecords: afterNative/, 'The post-restore IndexedDB merge uses SQLite work records as Android authority.'); assert.match(restoreMethodSource, /Array\.isArray\(authoritativeRecords\?\.\[storeName\]\)/, 'Native authoritative records are reconciled for each supported work store.'); assert.match(restoreMethodSource, /store\.put\(structuredClone\(record\)\)/, 'Native-authoritative work records replace stale browser mirrors only after archiving the displaced payload.'); assert.match(restoreMethodSource, /nativeConflictArchives\.push/, 'Native-vs-browser same-ID conflicts remain recoverable in audit history.'); assert.match(restoreMethodSource, /nativeRecords\.some\(record => String\(record\?\.status \|\| ''\)\.toUpperCase\(\) === 'ACTIVE'/, 'A stale browser active shift cannot be merged beside a different authoritative native active shift.');
const backupPanelSource = fs.readFileSync('src/components/admin/BackupRestorePanel.vue', 'utf8'); assert.match(backupPanelSource, /BackupService\.createBackup\(\),\s*15000/, 'A stalled canonical snapshot becomes a visible backup error instead of an indefinite spinner.'); assert.match(backupPanelSource, /await withTimeout\(BackupFileService\.downloadBackupText\(/, 'The success message waits for the export adapter to finish.');
const restoreJournalSource = fs.readFileSync('src/repositories/backupRepository.js', 'utf8'); assert.match(restoreJournalSource, /LOCAL_BACKUP_DB_VERSION = 3/); assert.match(restoreJournalSource, /createObjectStore\('restore_journal'/); assert.match(restoreJournalSource, /async saveRestoreJournal\(journal\)/); assert.match(restoreJournalSource, /async getRestoreJournal\(\)/); assert.match(restoreJournalSource, /async clearRestoreJournal\(restoreId\)/);
assert.match(backupSource, /saveRestoreJournal\(\{ id: 'current', restoreId, state: 'APPLYING', backup \}\)/, 'The full validated import is durable before either canonical store is mutated.'); assert.match(backupSource, /export const recoverPendingRestore = async/); assert.match(backupSource, /if \(activeRestoreAttempt\) return Promise\.reject/, 'Concurrent restores cannot overwrite each other’s durable journal.'); assert.match(backupSource, /Backup restore is blocked while a canonical reset is pending/); assert.match(backupSource, /Data reset is blocked while a backup restore is running/); assert.match(backupSource, /await recoverPendingRestore\(\)/, 'Reset resolves any interrupted restore before creating its checkpoint.'); assert.match(backupSource, /await backupRepository\.clearRestoreJournal\(journal\.restoreId\)/, 'The restore journal clears only after both-store merge and a merged checkpoint.'); assert.match(fs.readFileSync('src/application/startup/startupService.js', 'utf8'), /recoverPendingReset\(\)[\s\S]*recoverPendingRestore\(\)[\s\S]*recoverStaleSyncing\(\)/, 'Interrupted restore recovery runs before mutation replay.');
const competingActiveShift = mergeCanonicalBackupSnapshot(
  { shifts: [{ id: 'shift-live', status: 'ACTIVE' }], audit_history: [] },
  { shifts: [{ id: 'shift-from-old-backup', status: 'ACTIVE' }], audit_history: [] },
  { sourceExportedAt: valid.exportedAt },
)
assert.deepEqual(competingActiveShift.snapshot.shifts.map(record => record.id), ['shift-live'], 'Restore must not create a second active shift under a different ID.')
assert.equal(competingActiveShift.conflicts, 1)
assert.ok(competingActiveShift.snapshot.audit_history.some(record => record.action === 'RESTORE_CONFLICT_ARCHIVE' && record.entityId === 'shift-from-old-backup'), 'The skipped active shift must remain recoverable as a conflict archive.')

const nativePaginationSource = fs.readFileSync('src/infrastructure/android/nativeCanonicalWork.js', 'utf8')
assert.match(backupSource, /const readAllNativeWorkRecords = entityType => CanonicalWorkBoundary\.listAllRecords\(entityType\)/, 'Backup export must reuse the shared complete native pagination boundary.')
assert.match(fs.readFileSync('src/application/work/canonicalWorkBoundary.js', 'utf8'), /async listAllRecords\(entityType[\s\S]*limit: pageSize, offset[\s\S]*page\.totalCount[\s\S]*records\.length !== expectedTotal/, 'The application canonical boundary must paginate every native record and reject incomplete snapshots.')
assert.match(nativePaginationSource, /async listRecords\(\{ entityType, limit = 500, offset = 0 \} = \{\}\)/, 'The native bridge exposes offset-based record pagination.')
assert.match(nativePaginationSource, /totalCount: Number\(result\?\.totalCount \?\? result\?\.count\)/, 'The native bridge preserves total record count for complete pagination.')
assert.match(fs.readFileSync('android/app/src/main/java/com/kanishka/pwa/KfeCanonicalWorkStore.java', 'utf8'), /listRecords\(String entityType, int requestedLimit, int requestedOffset\)[\s\S]*SELECT COUNT\(\*\) FROM canonical_records[\s\S]*put\("totalCount", totalCount\)/, 'SQLite listRecords supports offset pages and reports total records.')
assert.match(fs.readFileSync('android/app/src/androidTest/java/com/kanishka/pwa/KfeNativeFullShiftAcceptanceTest.java', 'utf8'), /nativeRecordListPaginationReturnsEveryRecordBeyondTheFirstThousand[\s\S]*1005[\s\S]*getJSONArray\("records"\)\.length\(\)/, 'Android instrumentation verifies records beyond the first native page are returned.');
assert.match(fs.readFileSync('tools/android-exact-apk-smoke-gate.sh', 'utf8'), /nativeRecordListPaginationReturnsEveryRecordBeyondTheFirstThousand native-record-pagination 1/, 'The Android release gate executes the native pagination regression test.');
console.log('Backup contract: PASS')
