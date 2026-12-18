import { mkdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { AppError } from '../utils/AppError.js'

const MAX_BYTES = 1_000_000

// Only raster formats, identified by their first bytes, never by the name the
// browser sent. SVG is refused: it can carry scripts.
const TYPES = {
  'image/png': { ext: 'png', matches: (b) => b.length > 8 && b.readUInt32BE(0) === 0x89504e47 },
  'image/jpeg': { ext: 'jpg', matches: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/webp': { ext: 'webp', matches: (b) => b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' },
}

const DATA_URL = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/
const STORED_NAME = /^\/uploads\/([a-z]+-[0-9a-f]{18}\.(?:png|jpg|webp))$/

const invalid = (message) => new AppError(400, message, { code: 'VALIDATION_ERROR', fields: { image: message } })

/** Images uploaded from the admin panel (logo, teacher photos). */
export function createUploadService({ dir, log }) {
  return {
    /** Stores a base64 data URL and returns its public path, e.g. /uploads/logo-1a2b….webp */
    saveImage(dataUrl, prefix) {
      const match = DATA_URL.exec(dataUrl ?? '')
      if (!match) throw invalid('Rasm PNG, JPG yoki WEBP formatida bo‘lsin.')
      const bytes = Buffer.from(match[2], 'base64')
      if (bytes.length > MAX_BYTES) throw invalid('Rasm hajmi 1 MB dan oshmasin.')
      const type = TYPES[match[1]]
      if (!type.matches(bytes)) throw invalid('Fayl rasm emas yoki buzilgan.')
      mkdirSync(dir, { recursive: true })
      const name = `${prefix}-${randomBytes(9).toString('hex')}.${type.ext}`
      const temp = path.join(dir, `.${name}.tmp`)
      writeFileSync(temp, bytes, { flag: 'wx' })
      renameSync(temp, path.join(dir, name))
      return `/uploads/${name}`
    },

    /** Deletes a file stored by saveImage; anything else is ignored. */
    remove(publicPath) {
      const match = STORED_NAME.exec(publicPath ?? '')
      if (!match) return
      try {
        unlinkSync(path.join(dir, match[1]))
      } catch (error) {
        if (error.code !== 'ENOENT') log?.warn(`Faylni o‘chirib bo‘lmadi: ${match[1]} (${error.code})`)
      }
    },
  }
}
