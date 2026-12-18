import axios from 'axios'

export const UNAUTHORIZED_EVENT = 'ziyokor:unauthorized'

/** Single HTTP client for the whole app. The API lives on the same origin under /api. */
export const http = axios.create({
  baseURL: '/api',
  timeout: 15000,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
})

// When an admin session expires mid-work, tell the auth layer so it can send the
// user to the login page. Requests that expect 401 opt out with skipAuthEvent.
http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.skipAuthEvent) {
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT, { detail: error.response.data }))
    }
    return Promise.reject(error)
  },
)

/** A message that is safe and useful to show to the user, in Uzbek. */
export function getErrorMessage(error, fallback = 'Xatolik yuz berdi. Qayta urinib ko‘ring.') {
  if (axios.isCancel(error)) return ''
  const serverMessage = error?.response?.data?.error
  if (serverMessage) return serverMessage
  if (error?.code === 'ECONNABORTED') return 'Server javob bermadi. Birozdan so‘ng qayta urinib ko‘ring.'
  if (error?.request && !error.response) return 'Server bilan aloqa yo‘q. Internet aloqasini tekshiring.'
  return fallback
}

/** Per-field validation messages from the API ({ fieldName: message }). */
export const getFieldErrors = (error) => error?.response?.data?.fields ?? {}
