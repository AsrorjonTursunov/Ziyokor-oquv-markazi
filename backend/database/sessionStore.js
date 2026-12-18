import session from 'express-session'

/**
 * express-session store backed by the `sessions` table, so admin sessions
 * survive server restarts and deployments. Expired rows are pruned periodically.
 */
export class SqliteSessionStore extends session.Store {
  constructor(db, { defaultTtlMs = 8 * 3600_000, pruneIntervalMs = 15 * 60_000 } = {}) {
    super()
    this.defaultTtlMs = defaultTtlMs
    this.statements = {
      get: db.prepare('SELECT data FROM sessions WHERE sid = ? AND expires_at > ?'),
      set: db.prepare(`INSERT INTO sessions (sid, data, expires_at) VALUES (?, ?, ?)
        ON CONFLICT(sid) DO UPDATE SET data = excluded.data, expires_at = excluded.expires_at`),
      touch: db.prepare('UPDATE sessions SET expires_at = ? WHERE sid = ?'),
      destroy: db.prepare('DELETE FROM sessions WHERE sid = ?'),
      prune: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
      clear: db.prepare('DELETE FROM sessions'),
      length: db.prepare('SELECT COUNT(*) FROM sessions WHERE expires_at > ?').pluck(),
    }
    this.timer = setInterval(() => this.prune(), pruneIntervalMs)
    this.timer.unref() // never keep the process alive just for cleanup
  }

  expiresAt(sess) {
    const expires = sess?.cookie?.expires
    return expires ? new Date(expires).getTime() : Date.now() + this.defaultTtlMs
  }

  // Each method reports errors through the callback, as express-session expects.
  run(callback, fn) {
    let result
    try {
      result = fn()
    } catch (error) {
      return callback?.(error)
    }
    callback?.(null, result)
  }

  get(sid, callback) {
    this.run(callback, () => {
      const row = this.statements.get.get(sid, Date.now())
      return row ? JSON.parse(row.data) : null
    })
  }

  set(sid, sess, callback) {
    this.run(callback, () => {
      this.statements.set.run(sid, JSON.stringify(sess), this.expiresAt(sess))
    })
  }

  touch(sid, sess, callback) {
    this.run(callback, () => {
      this.statements.touch.run(this.expiresAt(sess), sid)
    })
  }

  destroy(sid, callback) {
    this.run(callback, () => {
      this.statements.destroy.run(sid)
    })
  }

  clear(callback) {
    this.run(callback, () => {
      this.statements.clear.run()
    })
  }

  length(callback) {
    this.run(callback, () => this.statements.length.get(Date.now()))
  }

  prune() {
    return this.statements.prune.run(Date.now()).changes
  }

  close() {
    clearInterval(this.timer)
  }
}
