import api from './api'

export const authService = {
  async register(payload) {
    const { data } = await api.post('/auth/register/', payload)
    return data
  },
  async login(payload) {
    const { data } = await api.post('/auth/login/', payload)
    return data
  },
  async getMe() {
    const { data } = await api.get('/auth/me/')
    return data
  },
  async updateMe(payload) {
    const { data } = await api.patch('/auth/me/', payload)
    return data
  },
  async changePassword(payload) {
    const { data } = await api.post('/auth/change-password/', payload)
    return data
  },
  async saveFcmToken(fcm_token) {
    const { data } = await api.post('/auth/fcm-token/', { fcm_token })
    return data
  },
  async getMyVerifications() {
    const { data } = await api.get('/accounts/verifications/')
    return data
  },
  async submitVerification(formData) {
    const { data } = await api.post('/accounts/verifications/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data
  },
  async adminGetUsers(params = {}) {
    const { data } = await api.get('/accounts/admin/users/', { params })
    return data
  },
  async adminUpdateUser(id, payload) {
    const { data } = await api.patch(`/accounts/admin/users/${id}/`, payload)
    return data
  },
  async adminGetVerifications(params = {}) {
    const { data } = await api.get('/accounts/admin/verifications/', { params })
    return data
  },
  async adminReviewVerification(id, payload) {
    const { data } = await api.patch(`/accounts/admin/verifications/${id}/review/`, payload)
    return data
  },
}
