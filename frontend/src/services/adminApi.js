import { http } from './http.js'

const data = (request) => request.then((r) => r.data)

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
