import api from './api'

export const complaintService = {
  async getComplaints(params = {}) {
    const { data } = await api.get('/complaints/', { params })
    return data
  },
  async createComplaint(payload) {
    const { data } = await api.post('/complaints/', payload)
    return data
  },
  async respondToComplaint(id, payload) {
    const { data } = await api.post(`/complaints/${id}/respond/`, payload)
    return data
  },
  async updateComplaintStatus(id, status) {
    const { data } = await api.patch(`/complaints/${id}/status/`, { status })
    return data
  },
}
