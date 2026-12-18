import session from 'express-session'

/** Cookie attributes shared by session creation and logout (clearCookie must match). */
export function sessionCookieOptions(config) {
  return {
    httpOnly: true, // not readable from JavaScript, so XSS cannot steal it
    sameSite: 'strict', // never sent on requests started by other sites (CSRF)
    secure: config.cookieSecure, // HTTPS only in production
    path: '/',
  }
}

export function createSessionMiddleware({ config, store }) {
  return session({
    name: config.cookieName,
    secret: config.sessionSecrets,
    store,
    resave: false,
    saveUninitialized: false, // no cookie until someone actually logs in
    rolling: true, // every request extends the idle timeout
    unset: 'destroy',
    cookie: { ...sessionCookieOptions(config), maxAge: config.sessionIdleHours * 3600_000 },
  })
}
