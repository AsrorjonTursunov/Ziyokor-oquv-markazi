// Centre details and system settings (TZ §17), stored as key/value rows.
// Nothing is pre-filled: contact details stay empty until the admin enters them.

// approach / mission: the website's "Biz haqimizda" texts; mapQuery: where the map points (coordinates or a place name);
// wisdom: sayings shown after an application is sent, one per line (empty → the website's default).
const CENTER_FIELDS = ['name', 'phone', 'phone2', 'address', 'landmark', 'mapQuery', 'hours', 'email', 'telegram', 'instagram', 'about', 'approach', 'mission', 'wisdom']
/** Uploaded centre images: the logo, and a photo of the building or interior for the website. */
export const CENTER_IMAGES = Object.freeze({ logo: 'logoUrl', photo: 'photoUrl' })
export const SYSTEM_DEFAULTS = Object.freeze({ dueDay: 10, reminderDaysBefore: 3, showStats: true })

const intSetting = (raw, fallback, min, max) => {
  const n = Number.parseInt(raw, 10)
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback
}

export function createSettingsService({ db }) {
  const statements = {
    all: db.prepare('SELECT key, value FROM settings'),
    upsert: db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`),
  }
  const read = () => Object.fromEntries(statements.all.all().map((r) => [r.key, r.value]))

  const toCenter = (values) => {
    const center = Object.fromEntries(CENTER_FIELDS.map((f) => [f, values[`center.${f}`] ?? '']))
    // The brand name from TZ §1 until the admin sets another one.
    center.name = center.name || 'ZIYOKOR'
    for (const [key, field] of Object.entries(CENTER_IMAGES)) center[field] = values[`center.${key}`] || null
    return center
  }
  const toSystem = (values) => ({
    dueDay: intSetting(values['system.dueDay'], SYSTEM_DEFAULTS.dueDay, 1, 28),
    reminderDaysBefore: intSetting(values['system.reminderDaysBefore'], SYSTEM_DEFAULTS.reminderDaysBefore, 0, 10),
    showStats: values['system.showStats'] === undefined ? SYSTEM_DEFAULTS.showStats : values['system.showStats'] === '1',
  })

  const save = db.transaction((entries) => {
    for (const [key, value] of entries) statements.upsert.run(key, value)
  })

  return {
    get() {
      const values = read()
      return { center: toCenter(values), system: toSystem(values) }
    },
    center: () => toCenter(read()),
    system: () => toSystem(read()),

    updateCenter(input) {
      save(CENTER_FIELDS.map((f) => [`center.${f}`, input[f] ?? '']))
      return toCenter(read())
    },

    updateSystem({ dueDay, reminderDaysBefore, showStats }) {
      save([
        ['system.dueDay', String(dueDay)],
        ['system.reminderDaysBefore', String(reminderDaysBefore)],
        ['system.showStats', showStats ? '1' : '0'],
      ])
      return toSystem(read())
    },

    /** Stores an image path ('logo' or 'photo') and returns the previous one (for deleting the old file). */
    setImage(key, publicPath) {
      if (!(key in CENTER_IMAGES)) throw new Error(`Unknown centre image: ${key}`)
      const previous = read()[`center.${key}`] || null
      save([[`center.${key}`, publicPath ?? '']])
      return previous
    },
  }
}
