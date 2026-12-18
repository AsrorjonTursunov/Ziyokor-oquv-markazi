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
export const teachersApi = crud('/admin/teachers')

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
