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
        // The contact map on the website is a Google Maps embed (no API key, no scripts on our page).
        frameSrc: ['https://www.google.com', 'https://maps.google.com'],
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

// Request bodies are small JSON, except images sent as data URLs: the logo, the
// centre photo, teacher photos and certificates. The browser resizes them first,
// but a 1600 px photo is still several hundred kilobytes.
const IMAGE_ROUTES = /^\/admin\/(?:settings\/(?:logo|photo)|teachers\/\d+\/photo|results\/\d+\/certificate)$/
const smallJson = express.json({ limit: '100kb' })
const imageJson = express.json({ limit: '1500kb' })
const jsonBody = (req, res, next) => (IMAGE_ROUTES.test(req.path) ? imageJson : smallJson)(req, res, next)

/** Uploaded images: random file names, so they can be cached for a long time. */
function serveUploads(app, dir) {
  app.use(
    '/uploads',
    express.static(dir, {
      index: false,
      dotfiles: 'ignore',
      immutable: true,
      maxAge: '30d',
      // An image never runs as a page, even if opened directly.
      setHeaders: (res) => res.set('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox"),
    }),
    (req, res) => res.status(404).end(),
  )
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
  const services = createServices({ db, config, clock, log })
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
    jsonBody,
    createApiRouter({ config, db, log, services, sessionStore, limiters }),
    notFoundApi,
  )

  serveUploads(app, config.uploadDir)
  if (config.serveFrontend) serveFrontend(app, config.frontendDist, log)
  app.use(errorHandler({ log }))

  app.locals.services = services
  app.locals.close = () => sessionStore.close()
  return app
}
