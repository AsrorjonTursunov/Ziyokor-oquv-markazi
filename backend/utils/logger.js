// Minimal structured logger: one line per event, written to stdout/stderr so
// systemd/journald (or pm2) collects it on the server. Never log passwords,
// session ids or request bodies.
const LEVELS = { silent: 0, error: 1, warn: 2, info: 3 }

export function createLogger(level = 'info') {
  const threshold = LEVELS[level] ?? LEVELS.info
  const write = (name, message, meta) => {
    if (LEVELS[name] > threshold) return
    const line = `${new Date().toISOString()} ${name.toUpperCase().padEnd(5)} ${message}${meta ? ' ' + JSON.stringify(meta) : ''}`
    if (name === 'info') console.log(line)
    else console.error(line)
  }
  return {
    info: (message, meta) => write('info', message, meta),
    warn: (message, meta) => write('warn', message, meta),
    error: (message, meta) => write('error', message, meta),
  }
}

export const silentLogger = createLogger('silent')
