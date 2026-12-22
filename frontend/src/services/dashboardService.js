import api from './api'

export const dashboardService = {
  async getPublicStats() {
    const { data } = await api.get('/dashboard/public-stats/')
    return data
  },
  async sendContactMessage(payload) {
    const { data } = await api.post('/dashboard/contact/', payload)
    return data
  },
  async getAdminOverview() {
    const { data } = await api.get('/dashboard/admin/overview/')
    return data
  },
  async getAIRecommendations(params = {}) {
    const { data } = await api.get('/dashboard/admin/ai-recommendations/', { params })
    return data
  },
  async approveAIMatch(payload) {
    const { data } = await api.post('/dashboard/admin/ai-recommendations/approve/', payload)
    return data
  },
  async getAdminListings(params = {}) {
    const { data } = await api.get('/dashboard/admin/listings/', { params })
    return data
  },
  async getAdminRequests(params = {}) {
    const { data } = await api.get('/dashboard/admin/requests/', { params })
    return data
  },
  async getAdminContacts() {
    const { data } = await api.get('/dashboard/admin/contact-messages/')
    return data
  },
  async resolveAdminContact(id, is_resolved = true) {
    const { data } = await api.patch(`/dashboard/admin/contact-messages/${id}/`, { is_resolved })
    return data
  },
}
