import { randomUUID } from 'node:crypto'

/** Gives each request an id (returned as X-Request-Id) so errors can be traced in logs. */
export function requestId() {
  return (req, res, next) => {
    req.id = randomUUID()
    res.set('X-Request-Id', req.id)
    next()
  }
}

/** One log line per request: method, path, status, duration. No bodies, no cookies. */
export function requestLogger(log) {
  return (req, res, next) => {
    const started = process.hrtime.bigint()
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6
      log.info(`${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${ms.toFixed(1)}ms`, {
        id: req.id.slice(0, 8),
        ip: req.ip,
      })
    })
    next()
  }
}
