import { http } from './http.js'

/** Public website: application form (TZ §4). */
export const sendApplication = (data) => http.post('/applications', data, { timeout: 10000 })
