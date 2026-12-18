import { http } from './http.js'

// 401 is an expected answer here, so these calls do not trigger the global
// "session expired" handling.
const quiet = { skipAuthEvent: true }

export const authApi = {
  me: (config) => http.get('/auth/me', { ...quiet, ...config }).then((r) => r.data.admin),
  login: (username, password) => http.post('/auth/login', { username, password }, quiet).then((r) => r.data.admin),
  // No body at all: a JSON `null` body is rejected by the API's strict JSON parser.
  logout: () => http.post('/auth/logout', undefined, quiet),
}
