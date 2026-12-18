import { randomBytes } from 'node:crypto'
import bcrypt from 'bcrypt'
import { AppError, conflict, notFound } from '../utils/AppError.js'
import { checkPasswordStrength, hashPassword, hashRounds, verifyPassword } from '../utils/password.js'

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,32}$/

/** The admin as the API exposes it: never includes the password hash. */
export function toPublicAdmin(row) {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    lastLoginAt: row.last_login_at,
  }
}

export function createAuthService({ db, config }) {
  // Compared against when the username does not exist, so a wrong username and a
  // wrong password take the same time and the response does not reveal which it was.
  const dummyHash = bcrypt.hashSync(randomBytes(24).toString('hex'), config.bcryptRounds)

  const statements = {
    byUsername: db.prepare('SELECT * FROM admins WHERE username = ?'),
    byId: db.prepare('SELECT id, username, full_name, session_version, last_login_at FROM admins WHERE id = ?'),
    count: db.prepare('SELECT COUNT(*) FROM admins').pluck(),
    usernames: db.prepare('SELECT username FROM admins ORDER BY id').pluck(),
    insert: db.prepare('INSERT INTO admins (username, password_hash, full_name) VALUES (?, ?, ?)'),
    touchLogin: db.prepare('UPDATE admins SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?'),
    rehash: db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?'),
    setPassword: db.prepare(`UPDATE admins
      SET password_hash = ?, session_version = session_version + 1, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`),
  }

  /** Returns the admin row for valid credentials, otherwise null. */
  async function verifyCredentials(username, password) {
    const admin = statements.byUsername.get(username)
    const valid = await verifyPassword(password, admin?.password_hash ?? dummyHash)
    if (!admin || !valid) return null

    // Transparently upgrade old hashes when BCRYPT_ROUNDS is raised.
    if (hashRounds(admin.password_hash) < config.bcryptRounds) {
      statements.rehash.run(await hashPassword(password, config.bcryptRounds), admin.id)
    }
    statements.touchLogin.run(admin.id)
    return statements.byId.get(admin.id)
  }

  /** The admin behind a session, or undefined if the account no longer exists. */
  const findSessionAdmin = (id) => statements.byId.get(id)

  const adminCount = () => statements.count.get()
  const listUsernames = () => statements.usernames.all()

  /** Used by the create-admin script. Only one admin account is allowed for now. */
  async function createAdmin({ username, fullName = '', password }) {
    if (adminCount() > 0) throw conflict('Admin allaqachon yaratilgan.', { code: 'ADMIN_EXISTS' })
    if (!USERNAME_PATTERN.test(username)) {
      throw new AppError(400, 'Login 3–32 belgi: lotin harflari, raqamlar, nuqta, chiziqcha yoki pastki chiziq.', { code: 'INVALID_USERNAME' })
    }
    const problem = checkPasswordStrength(password, { username })
    if (problem) throw new AppError(400, problem, { code: 'WEAK_PASSWORD' })
    const hash = await hashPassword(password, config.bcryptRounds)
    const { lastInsertRowid } = statements.insert.run(username, hash, fullName.trim().slice(0, 100))
    return statements.byId.get(Number(lastInsertRowid))
  }

  /** Sets a new password and invalidates every existing session of that admin. */
  async function setPassword(username, newPassword) {
    const admin = statements.byUsername.get(username)
    if (!admin) throw notFound('Bunday admin topilmadi.')
    const problem = checkPasswordStrength(newPassword, { username: admin.username })
    if (problem) throw new AppError(400, problem, { code: 'WEAK_PASSWORD' })
    statements.setPassword.run(await hashPassword(newPassword, config.bcryptRounds), admin.id)
    return statements.byId.get(admin.id)
  }

  return { verifyCredentials, findSessionAdmin, adminCount, listUsernames, createAdmin, setPassword }
}
