import api from './api'

export const notificationService = {
  async getNotifications() {
    const { data } = await api.get('/notifications/')
    return data
  },
  async markRead(id) {
    const { data } = await api.post(`/notifications/${id}/read/`)
    return data
  },
  async markAllRead() {
    const { data } = await api.post('/notifications/read-all/')
    return data
  },
}
