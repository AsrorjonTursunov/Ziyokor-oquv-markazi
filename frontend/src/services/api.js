import { http } from './http.js'

/** Public website: application form (TZ §4). */
export const sendApplication = (data) => http.post('/applications', data, { timeout: 10000 })

/** Published website content (TZ §4): centre details, courses, teachers, results, reviews. */
export const fetchSite = (config) => http.get('/public/site', { timeout: 10000, ...config }).then((r) => r.data)
