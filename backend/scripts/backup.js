// Makes a backup: a verified copy of the database plus the uploaded images, and
// deletes nightly copies older than the newest BACKUP_KEEP. The server may keep running.
// On the server a systemd timer runs it every night (deploy/systemd/ziyokor-backup.timer).
// Usage:  npm run backup
import { loadConfig, ConfigError } from '../config/env.js'
import { BackupError, createBackup } from '../database/backup.js'
import { formatSize } from './format.js'

try {
  const config = loadConfig()
  const result = createBackup({
    dbPath: config.dbPath,
    backupDir: config.backupDir,
    uploadDir: config.uploadDir,
    keep: config.backupKeep,
    timeZone: config.timezone,
  })
  console.log(`Zaxira nusxa tayyor: ${result.file} (${formatSize(result.size)}, sxema v${result.version})`)
  console.log(`Rasmlar: jami ${result.images.total} ta, ${result.images.copied} tasi yangi nusxalandi.`)
  if (result.removed.length) {
    console.log(`Eski nusxalar o‘chirildi: ${result.removed.length} ta (eng yangi ${config.backupKeep} tasi saqlanadi).`)
  }
} catch (error) {
  if (!(error instanceof BackupError || error instanceof ConfigError)) throw error
  console.error(`Xato: ${error.message}`)
  process.exitCode = 1
}
