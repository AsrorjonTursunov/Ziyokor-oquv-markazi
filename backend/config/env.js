// Application configuration, read once from environment variables (and backend/.env).
// Every value is validated here so the server refuses to start with an unsafe setup
// instead of failing later at runtime.
import { existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const BACKEND_DIR = fileURLToPath(new URL('..', import.meta.url))

export class ConfigError extends Error {
  constructor(problems) {
    super(`Konfiguratsiya xatosi:\n  - ${problems.join('\n  - ')}`)
    this.name = 'ConfigError'
    this.problems = problems
  }
}

const ENVIRONMENTS = ['development', 'production', 'test']
const LOG_LEVELS = ['silent', 'error', 'warn', 'info']

/** Loads backend/.env (if present) into process.env, then builds the config. */
export function loadConfig() {
  const envFile = path.join(BACKEND_DIR, '.env')
  // Variables already set in the real environment take precedence over the file.
  if (existsSync(envFile)) process.loadEnvFile(envFile)
  return createConfig(process.env)
}

/** Pure function: builds and validates the config from a plain env object. */
export function createConfig(env = {}) {
  const problems = []
  const read = (name) => {
    const value = env[name]
    return value === undefined || String(value).trim() === '' ? undefined : String(value).trim()
  }
  const int = (name, fallback, { min, max }) => {
    const raw = read(name)
    if (raw === undefined) return fallback
    const n = Number(raw)
    if (!Number.isInteger(n) || n < min || n > max) {
      problems.push(`${name} ${min}..${max} oralig‘idagi butun son bo‘lishi kerak (hozir: "${raw}").`)
      return fallback
    }
    return n
  }
  const bool = (name, fallback) => {
    const raw = read(name)?.toLowerCase()
    if (raw === undefined) return fallback
    if (['true', '1', 'yes'].includes(raw)) return true
    if (['false', '0', 'no'].includes(raw)) return false
    problems.push(`${name} true yoki false bo‘lishi kerak (hozir: "${raw}").`)
    return fallback
  }
  const resolvePath = (value) => (value === ':memory:' ? value : path.resolve(BACKEND_DIR, value))

  const nodeEnv = read('NODE_ENV') ?? 'development'
  if (!ENVIRONMENTS.includes(nodeEnv)) problems.push(`NODE_ENV quyidagilardan biri bo‘lishi kerak: ${ENVIRONMENTS.join(', ')}.`)
  const isProduction = nodeEnv === 'production'
  const isTest = nodeEnv === 'test'

  // Sessions are signed with SESSION_SECRET. Several comma-separated secrets allow
  // rotation: the first signs new cookies, the others are still accepted.
  let sessionSecrets = (read('SESSION_SECRET') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  let generatedSessionSecret = false
  if (sessionSecrets.length === 0) {
    if (isProduction) problems.push('SESSION_SECRET production rejimida majburiy.')
    sessionSecrets = [randomBytes(48).toString('base64url')]
    generatedSessionSecret = true
  } else if (sessionSecrets.some((s) => s.length < 32)) {
    problems.push('SESSION_SECRET kamida 32 belgidan iborat bo‘lishi kerak.')
  }

  // Express "trust proxy": in production Node sits behind Nginx on the same host.
  // Never trust every hop ("true"), or clients could spoof their IP address.
  let trustProxy = isProduction ? 'loopback' : false
  const rawTrust = read('TRUST_PROXY')
  if (rawTrust !== undefined) {
    if (rawTrust.toLowerCase() === 'true') problems.push('TRUST_PROXY=true xavfli. "loopback", hop soni yoki IP manzil kiriting.')
    else if (rawTrust.toLowerCase() === 'false') trustProxy = false
    else if (/^\d+$/.test(rawTrust)) trustProxy = Number(rawTrust)
    else trustProxy = rawTrust
  }

  const allowedOrigins = []
  for (const origin of (read('APP_ORIGIN') ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
    try {
      allowedOrigins.push(new URL(origin).origin)
    } catch {
      problems.push(`APP_ORIGIN noto‘g‘ri URL: "${origin}".`)
    }
  }

  const timezone = read('TIMEZONE') ?? 'Asia/Tashkent'
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone })
  } catch {
    problems.push(`TIMEZONE noto‘g‘ri: "${timezone}".`)
  }

  const logLevel = read('LOG_LEVEL') ?? (isTest ? 'silent' : 'info')
  if (!LOG_LEVELS.includes(logLevel)) problems.push(`LOG_LEVEL quyidagilardan biri bo‘lishi kerak: ${LOG_LEVELS.join(', ')}.`)

  const cookieSecure = bool('COOKIE_SECURE', isProduction)

  const config = {
    env: nodeEnv,
    isProduction,
    isTest,
    port: int('PORT', 4000, { min: 1, max: 65535 }),
    // Bind to loopback by default: in production only Nginx should reach Node.
    host: read('HOST') ?? '127.0.0.1',
    dbPath: resolvePath(read('DB_PATH') ?? 'database/ziyokor.db'),
    backupDir: resolvePath(read('BACKUP_DIR') ?? 'backups'),
    // Nightly backups kept by "npm run backup"; older ones are deleted.
    backupKeep: int('BACKUP_KEEP', 30, { min: 1, max: 365 }),
    // Logo and teacher photos uploaded in the admin panel (served at /uploads).
    uploadDir: resolvePath(read('UPLOAD_DIR') ?? 'uploads'),
    sessionSecrets,
    generatedSessionSecret,
    sessionIdleHours: int('SESSION_IDLE_HOURS', 8, { min: 1, max: 72 }),
    sessionMaxDays: int('SESSION_MAX_DAYS', 7, { min: 1, max: 30 }),
    cookieSecure,
    // The __Host- prefix makes browsers reject the cookie unless it is Secure,
    // has Path=/ and no Domain, which blocks cookie injection from subdomains.
    cookieName: cookieSecure ? '__Host-ziyokor.sid' : 'ziyokor.sid',
    trustProxy,
    allowedOrigins,
    timezone,
    bcryptRounds: int('BCRYPT_ROUNDS', isTest ? 4 : 12, { min: isTest ? 4 : 10, max: 15 }),
    serveFrontend: bool('SERVE_FRONTEND', isProduction),
    frontendDist: resolvePath(read('FRONTEND_DIST') ?? '../frontend/dist'),
    logLevel,
  }

  if (problems.length) throw new ConfigError(problems)
  return Object.freeze(config)
}
