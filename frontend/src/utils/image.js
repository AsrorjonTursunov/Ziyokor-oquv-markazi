// Images are resized in the browser before upload: a phone photo of several MB
// becomes a small WEBP (or PNG/JPEG where WEBP encoding is unsupported).

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp']
export const IMAGE_ACCEPT = ACCEPTED.join(',')

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Rasmni o‘qib bo‘lmadi. Boshqa fayl tanlang.'))
    }
    img.src = url
  })
}

/**
 * Returns a data URL no larger than `maxSize` px on its longer side.
 * `square` crops the centre (teacher photos); logos keep their shape and transparency.
 */
export async function resizeImage(file, { maxSize = 800, square = false } = {}) {
  if (!ACCEPTED.includes(file.type)) throw new Error('Faqat PNG, JPG yoki WEBP rasm yuklang.')
  if (file.size > 15 * 1024 * 1024) throw new Error('Rasm hajmi 15 MB dan oshmasin.')
  const img = await loadImage(file)
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  const sx = square ? (img.naturalWidth - side) / 2 : 0
  const sy = square ? (img.naturalHeight - side) / 2 : 0
  const sw = square ? side : img.naturalWidth
  const sh = square ? side : img.naturalHeight
  const scale = Math.min(1, maxSize / Math.max(sw, sh))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(sw * scale))
  canvas.height = Math.max(1, Math.round(sh * scale))
  canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
  let result = canvas.toDataURL('image/webp', 0.86)
  // Browsers without WEBP encoding return PNG; photos are smaller as JPEG.
  if (!result.startsWith('data:image/webp') && square) result = canvas.toDataURL('image/jpeg', 0.86)
  if (result.length > 1_350_000) throw new Error('Rasm juda katta. Kichikroq rasm tanlang.')
  return result
}
