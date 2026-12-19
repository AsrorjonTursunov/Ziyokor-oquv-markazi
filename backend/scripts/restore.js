// Restores the database from a backup and brings back images it refers to.
// The current database is kept first (backups/pre-restore-*.db), so a restore
// can itself be undone.
//
// Usage (stop the server first: sudo systemctl stop ziyokor):
//   npm run restore                        lists the backups
//   npm run restore -- <file>              restores one, after a confirmation
//   npm run restore -- <file> --yes        without the question (automation)
import { existsSync } from 'node:fs'
import { loadConfig, ConfigError } from '../config/env.js'
import { BackupError, listBackups, resolveBackupFile, restoreBackup } from '../database/backup.js'
import { createPrompter } from '../utils/prompt.js'
import { formatDateTime, formatSize } from './format.js'

const KIND_LABELS = { scheduled: 'kunlik', 'pre-migration': 'migratsiyadan oldin', 'pre-restore': 'tiklashdan oldin', other: 'boshqa' }
const CONFIRM_WORD = 'TIKLASH'

/** True if the server answers on its own address: restoring under it would lose data. */
async function serverIsRunning(config) {
  const host = ['0.0.0.0', '::', ''].includes(config.host) ? '127.0.0.1' : config.host
  const url = `http://${host.includes(':') ? `[${host}]` : host}:${config.port}/api/health`
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) })
    return res.ok
  } catch {
    return false
  }
}

function printList(config) {
  const backups = listBackups(config.backupDir)
  if (backups.length === 0) {
    console.log(`Zaxira nusxalar yo‘q (${config.backupDir}). Yaratish: npm run backup`)
    return
  }
  console.log(`Zaxira nusxalar (${config.backupDir}), eng yangisi tepada:\n`)
  for (const b of backups) {
    console.log(`  ${b.name.padEnd(48)} ${formatDateTime(b.modifiedAt, config.timezone)}  ${formatSize(b.size).padStart(9)}  ${KIND_LABELS[b.kind]}`)
  }
  console.log('\nTiklash: npm run restore -- <fayl nomi>   (avval: sudo systemctl stop ziyokor)')
}

async function main() {
  const config = loadConfig()
  const args = process.argv.slice(2)
  const yes = args.includes('--yes')
  const source = args.find((a) => !a.startsWith('--'))
  if (!source) return printList(config)

  const file = resolveBackupFile(config.backupDir, source)
  if (await serverIsRunning(config)) {
    throw new BackupError('Server ishlab turibdi. Avval to‘xtating: sudo systemctl stop ziyokor')
  }

  console.log(`Ma’lumotlar bazasi shu nusxa bilan almashtiriladi:\n  ${file}`)
  if (existsSync(config.dbPath)) {
    console.log(`Hozirgi baza o‘chirilmaydi: ${config.backupDir} ichida pre-restore-*.db nomi bilan saqlanadi.`)
  }
  if (!yes) {
    const prompt = createPrompter()
    let answer = ''
    try {
      answer = await prompt.ask(`Davom etish uchun ${CONFIRM_WORD} deb yozing: `)
    } catch {
      // No answer at all (input closed): treated as "no".
    } finally {
      prompt.close()
    }
    if (answer.trim() !== CONFIRM_WORD) throw new BackupError('Bekor qilindi: hech narsa o‘zgarmadi.')
  }

  const result = restoreBackup({ dbPath: config.dbPath, backupDir: config.backupDir, uploadDir: config.uploadDir, source: file, timeZone: config.timezone })
  console.log(`\nTiklandi (sxema v${result.version}).`)
  if (result.previous) console.log(`Oldingi baza saqlandi: ${result.previous}`)
  console.log(`Rasmlar: ${result.images.copied} tasi qaytarildi.`)
  console.log('Endi serverni ishga tushiring: sudo systemctl start ziyokor')
}

try {
  await main()
} catch (error) {
  if (!(error instanceof BackupError || error instanceof ConfigError)) throw error
  console.error(`Xato: ${error.message}`)
  process.exitCode = 1
}
