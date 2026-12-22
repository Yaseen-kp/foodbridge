import api from './api'

export const requestService = {
  async createRequest(payload) {
    const { data } = await api.post('/requests/', payload)
    return data
  },
  async getMyRequests(params = {}) {
    const { data } = await api.get('/requests/my/', { params })
    return data
  },
  async getIncomingRequests(params = {}) {
    const { data } = await api.get('/requests/incoming/', { params })
    return data
  },
  async approveRequest(id, donor_note = '') {
    const { data } = await api.post(`/requests/${id}/approve/`, { donor_note })
    return data
  },
  async rejectRequest(id, donor_note = '') {
    const { data } = await api.post(`/requests/${id}/reject/`, { donor_note })
    return data
  },
  async completeRequest(id) {
    const { data } = await api.post(`/requests/${id}/complete/`, {})
    return data
  },
  async confirmRequest(id) {
    const { data } = await api.post(`/requests/${id}/confirm/`, {})
    return data
  },
  async confirmDelivery(id) {
    const { data } = await api.post(`/requests/${id}/confirm-delivery/`, {})
    return data
  },
  async cancelRequest(id) {
    const { data } = await api.post(`/requests/${id}/cancel/`, {})
    return data
  },
  async getVolunteerAvailable() {
    const { data } = await api.get('/requests/volunteer/available/')
    return data
  },
  async getVolunteerMyDeliveries(params = {}) {
    const { data } = await api.get('/requests/volunteer/my-deliveries/', { params })
    return data
  },
  async acceptDelivery(id, volunteer_note = '') {
    const { data } = await api.post(`/requests/volunteer/${id}/accept/`, { volunteer_note })
    return data
  },
  async receiveDeliveryFood(id) {
    const { data } = await api.post(`/requests/volunteer/${id}/receive/`, {})
    return data
  },
  async deliverDeliveryFood(id) {
    const { data } = await api.post(`/requests/volunteer/${id}/deliver/`, {})
    return data
  },
}
