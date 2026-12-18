import { loadConfig, ConfigError } from '../config/env.js'
import { openDatabase } from '../database/db.js'
import { runMigrations } from '../database/migrate.js'
import { createAuthService } from '../services/authService.js'
import { AppError } from '../utils/AppError.js'
import { checkPasswordStrength, PASSWORD_MIN_LENGTH } from '../utils/password.js'
import { createPrompter } from '../utils/prompt.js'

/** Opens config, database and auth service for a script, and closes them afterwards. */
export async function runScript(main) {
  let db
  let prompt
  try {
    const config = loadConfig()
    db = openDatabase(config.dbPath)
    runMigrations(db, { backupDir: config.backupDir, log: (m) => console.log(m) })
    prompt = createPrompter()
    await main({ config, db, auth: createAuthService({ db, config }), prompt })
  } catch (error) {
    if (error instanceof AppError || error instanceof ConfigError) {
      console.error(`\nXato: ${error.message}`)
      process.exitCode = 1
    } else {
      throw error
    }
  } finally {
    prompt?.close()
    db?.close()
  }
}

/** Asks for a new password twice, hidden. Retries up to 3 times in a terminal. */
export async function askNewPassword(prompt, username) {
  const attempts = prompt.interactive ? 3 : 1
  for (let i = 1; i <= attempts; i++) {
    const password = await prompt.ask(`Parol (kamida ${PASSWORD_MIN_LENGTH} belgi): `, { hidden: true })
    const problem = checkPasswordStrength(password, { username })
    if (problem) {
      console.error(problem)
      continue
    }
    const repeat = await prompt.ask('Parolni takrorlang: ', { hidden: true })
    if (repeat !== password) {
      console.error('Parollar mos kelmadi.')
      continue
    }
    return password
  }
  throw new AppError(400, 'Parol o‘rnatilmadi.')
}
