import api from './api'

export const feedbackService = {
  async getFeedback(params = {}) {
    const { data } = await api.get('/feedback/', { params })
    return data
  },
  async submitFeedback(payload) {
    const { data } = await api.post('/feedback/', payload)
    return data
  },
}
