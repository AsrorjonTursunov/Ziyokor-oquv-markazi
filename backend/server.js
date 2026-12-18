import { loadConfig, ConfigError } from './config/env.js'
import { openDatabase } from './database/db.js'
import { runMigrations } from './database/migrate.js'
import { createApp } from './app.js'
import { createLogger } from './utils/logger.js'
import { startReminderSchedule } from './services/reminderService.js'

let config
try {
  config = loadConfig()
} catch (error) {
  if (!(error instanceof ConfigError)) throw error
  console.error(error.message)
  process.exit(1)
}

const log = createLogger(config.logLevel)
if (config.generatedSessionSecret) {
  log.warn('SESSION_SECRET o‘rnatilmagan: vaqtinchalik kalit ishlatilmoqda. Server qayta ishga tushganda sessiyalar bekor bo‘ladi.')
}
if (config.isProduction && !config.cookieSecure) {
  log.warn('COOKIE_SECURE=false: production rejimida sayt faqat HTTPS orqali ochilishi kerak.')
}

const db = openDatabase(config.dbPath)
runMigrations(db, { backupDir: config.backupDir, log: (message) => log.info(message) })

const app = createApp({ config, db, log })
const server = app.listen(config.port, config.host, () => {
  log.info(`API tayyor: http://${config.host}:${config.port} (${config.env})`)
})
// Payment-day and debt notifications (TZ §16): checked now and every hour.
const stopReminders = startReminderSchedule({ reminders: app.locals.services.reminders, log })
server.on('error', (error) => {
  log.error(`Serverni ishga tushirib bo‘lmadi: ${error.message}`)
  process.exit(1)
})

// Graceful shutdown: finish in-flight requests, then close the database so the
// WAL is checkpointed into the main file (important for backups and copies).
let stopping = false
function shutdown(reason, exitCode = 0) {
  if (stopping) return
  stopping = true
  log.info(`To‘xtatilmoqda (${reason})...`)
  setTimeout(() => {
    log.error('10 soniyada to‘xtamadi, majburan yopilmoqda.')
    process.exit(1)
  }, 10_000).unref()
  stopReminders()
  server.close(() => {
    app.locals.close()
    db.close()
    log.info('Server to‘xtatildi.')
    process.exit(exitCode)
  })
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
process.on('unhandledRejection', (reason) => {
  log.error('Unhandled promise rejection', { reason: String(reason?.stack ?? reason) })
  shutdown('unhandledRejection', 1)
})
process.on('uncaughtException', (error) => {
  log.error('Uncaught exception', { error: error.stack })
  shutdown('uncaughtException', 1)
})
