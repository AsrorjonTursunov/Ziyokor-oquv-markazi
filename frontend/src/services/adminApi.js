import { http } from './http.js'

const data = (request) => request.then((r) => r.data)

/** Drops empty filters so the URL stays clean and the API sees only real values. */
const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== false))

/** Standard REST client for one admin module. */
function crud(base) {
  return {
    list: (params, config) => data(http.get(base, { params: clean(params), ...config })),
    options: (params, config) => data(http.get(`${base}/options`, { params: clean(params), ...config })).then((d) => d.items),
    get: (id, config) => data(http.get(`${base}/${id}`, config)),
    create: (body) => data(http.post(base, body)),
    update: (id, body) => data(http.put(`${base}/${id}`, body)),
    remove: (id) => data(http.delete(`${base}/${id}`)),
  }
}

export const dashboardApi = {
  summary: (config) => data(http.get('/admin/dashboard/summary', config)),
}

export const searchApi = {
  search: (q, config) => data(http.get('/admin/search', { params: { q }, ...config })).then((d) => d.results),
}

export const notificationsApi = {
  list: (params, config) => data(http.get('/admin/notifications', { params, ...config })),
  unreadCount: (config) => data(http.get('/admin/notifications/unread-count', config)).then((d) => d.unread),
  setRead: (id, isRead) => data(http.patch(`/admin/notifications/${id}`, { isRead })),
  markAllRead: () => data(http.post('/admin/notifications/read-all')),
}

export const coursesApi = crud('/admin/courses')
export const teachersApi = {
  ...crud('/admin/teachers'),
  uploadPhoto: (id, image) => data(http.post(`/admin/teachers/${id}/photo`, { image }, { timeout: 30000 })),
  removePhoto: (id) => data(http.delete(`/admin/teachers/${id}/photo`)),
}

export const groupsApi = {
  ...crud('/admin/groups'),
  enroll: (groupId, body) => data(http.post(`/admin/groups/${groupId}/students`, body)).then((d) => d.enrollment),
}

export const enrollmentsApi = {
  updateTerms: (id, body) => data(http.put(`/admin/enrollments/${id}`, body)).then((d) => d.enrollment),
  leave: (id, leftDate) => data(http.post(`/admin/enrollments/${id}/leave`, { leftDate })).then((d) => d.enrollment),
  remove: (id) => data(http.delete(`/admin/enrollments/${id}`)),
}

export const studentsApi = {
  ...crud('/admin/students'),
  setStatus: (id, status) => data(http.patch(`/admin/students/${id}/status`, { status })),
}

export const applicationsApi = {
  list: (params, config) => data(http.get('/admin/applications', { params: clean(params), ...config })),
  get: (id, config) => data(http.get(`/admin/applications/${id}`, config)),
  update: (id, body) => data(http.put(`/admin/applications/${id}`, body)),
  remove: (id) => data(http.delete(`/admin/applications/${id}`)),
}

export const attendanceApi = {
  sheet: (groupId, date, config) => data(http.get('/admin/attendance/sheet', { params: { groupId, date }, ...config })),
  save: (body) => data(http.put('/admin/attendance/sheet', body)),
  removeDay: (groupId, date) => data(http.delete('/admin/attendance/sheet', { params: { groupId, date } })),
  history: (groupId, config) => data(http.get('/admin/attendance/history', { params: { groupId }, ...config })),
  report: (groupId, period, config) => data(http.get('/admin/attendance/report', { params: { groupId, period }, ...config })),
}

export const paymentsApi = {
  list: (params, config) => data(http.get('/admin/payments', { params: clean(params), ...config })),
  summary: (config) => data(http.get('/admin/payments/summary', config)),
  debtors: (params, config) => data(http.get('/admin/payments/debtors', { params: clean(params), ...config })),
  create: (body) => data(http.post('/admin/payments', body)),
  cancel: (id, reason) => data(http.post(`/admin/payments/${id}/cancel`, { reason })),
}

export const resultsApi = {
  ...crud('/admin/results'),
  uploadCertificate: (id, image) => data(http.post(`/admin/results/${id}/certificate`, { image }, { timeout: 30000 })),
  removeCertificate: (id) => data(http.delete(`/admin/results/${id}/certificate`)),
}

export const testimonialsApi = {
  list: (config) => data(http.get('/admin/testimonials', config)).then((d) => d.items),
  create: (body) => data(http.post('/admin/testimonials', body)),
  update: (id, body) => data(http.put(`/admin/testimonials/${id}`, body)),
  remove: (id) => data(http.delete(`/admin/testimonials/${id}`)),
}

export const settingsApi = {
  get: (config) => data(http.get('/admin/settings', config)),
  updateCenter: (body) => data(http.put('/admin/settings/center', body)).then((d) => d.center),
  updateSystem: (body) => data(http.put('/admin/settings/system', body)).then((d) => d.system),
  uploadLogo: (image) => data(http.post('/admin/settings/logo', { image }, { timeout: 30000 })).then((d) => d.center),
  removeLogo: () => data(http.delete('/admin/settings/logo')).then((d) => d.center),
  uploadPhoto: (image) => data(http.post('/admin/settings/photo', { image }, { timeout: 30000 })).then((d) => d.center),
  removePhoto: () => data(http.delete('/admin/settings/photo')).then((d) => d.center),
}

export const profileApi = {
  update: (body) => data(http.put('/admin/profile', body)).then((d) => d.admin),
  changePassword: (body) => data(http.post('/admin/profile/password', body)),
}

/** A random key for one submission of a form (makes retries safe). */
export function newRequestKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export const reportsApi = {
  get: (report, params, config) => data(http.get(`/admin/reports/${report}`, { params: clean(params), ...config })),
  /** Downloads the report as PDF or Excel under the file name the server gives. */
  async download(report, params, format) {
    try {
      const res = await http.get(`/admin/reports/${report}/export`, {
        params: { ...clean(params), format },
        responseType: 'blob',
        timeout: 60000,
      })
      const name = /filename="([^"]+)"/.exec(res.headers['content-disposition'] ?? '')?.[1] ?? `ziyokor-hisobot.${format}`
      const url = URL.createObjectURL(res.data)
      const link = document.createElement('a')
      link.href = url
      link.download = name
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      return name
    } catch (error) {
      // Error responses arrive as a Blob too: turn them back into the usual JSON.
      if (error.response?.data instanceof Blob) {
        try {
          error.response.data = JSON.parse(await error.response.data.text())
        } catch {
          // keep the generic message
        }
      }
      throw error
    }
  },
}
