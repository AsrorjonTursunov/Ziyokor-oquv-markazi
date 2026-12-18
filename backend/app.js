import { existsSync } from 'node:fs'
import path from 'node:path'
import express from 'express'
import helmet from 'helmet'
import { createServices } from './services/index.js'
import { createApiRouter } from './routes/index.js'
import { SqliteSessionStore } from './database/sessionStore.js'
import { createRateLimiters } from './middleware/rateLimits.js'
import { csrfProtection } from './middleware/csrf.js'
import { requestId, requestLogger } from './middleware/requestContext.js'
import { errorHandler, notFoundApi } from './middleware/errorHandler.js'
import { AppError } from './utils/AppError.js'
import { createClock } from './utils/clock.js'
import { createLogger } from './utils/logger.js'

function helmetOptions(config) {
  const https = config.cookieSecure
  return {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: https ? [] : null,
      },
    },
    hsts: https ? { maxAge: 31_536_000, includeSubDomains: true } : false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  }
}

// API responses contain personal and financial data: never cache them.
const noStore = (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
}

/** In production one Node process serves both the API and the built frontend. */
function serveFrontend(app, dist, log) {
  const index = path.join(dist, 'index.html')
  if (!existsSync(index)) {
    log.warn(`Frontend build topilmadi: ${dist}. "npm run build" buyrug‘ini bajaring.`)
    return
  }
  // Hashed file names: safe to cache for a year.
  app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y', index: false, fallthrough: false }))
  app.use(express.static(dist, { index: false, maxAge: '1h' }))
  // Client-side routes (/, /admin/...) all load the single-page app. A missing file
  // (anything with an extension, e.g. /bino.jpg) gets a real 404 instead of HTML.
  app.get(/^\/(?!api(?:\/|$)).*/, (req, res, next) => {
    if (path.extname(req.path)) return next(new AppError(404, 'Topilmadi.', { code: 'NOT_FOUND' }))
    res.set('Cache-Control', 'no-cache')
    res.sendFile(index)
  })
}

/**
 * Builds the Express application. Has no side effects beyond the given database,
 * so tests create isolated instances with an in-memory database.
 */
export function createApp({ config, db, log = createLogger(config.logLevel), clock = createClock(config.timezone) }) {
  const services = createServices({ db, config, clock })
  const sessionStore = new SqliteSessionStore(db, { defaultTtlMs: config.sessionIdleHours * 3600_000 })
  const limiters = createRateLimiters()

  const app = express()
  app.set('trust proxy', config.trustProxy)
  app.disable('x-powered-by')

  app.use(requestId())
  if (config.logLevel === 'info') app.use(requestLogger(log))
  app.use(helmet(helmetOptions(config)))

  app.use(
    '/api',
    noStore,
    limiters.api,
    csrfProtection(config),
    express.json({ limit: '100kb' }),
    createApiRouter({ config, db, log, services, sessionStore, limiters }),
    notFoundApi,
  )

  if (config.serveFrontend) serveFrontend(app, config.frontendDist, log)
  app.use(errorHandler({ log }))

  app.locals.services = services
  app.locals.close = () => sessionStore.close()
  return app
}
