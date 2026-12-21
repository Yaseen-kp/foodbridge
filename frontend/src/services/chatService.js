import api from './api'

export const chatService = {
  async getThreads() {
    const { data } = await api.get('/requests/chats/')
    return data
  },
  async startOrGetThread(payload) {
    const { data } = await api.post('/requests/chats/start/', payload)
    return data
  },
  async getThread(threadId) {
    const { data } = await api.get(`/requests/chats/${threadId}/`)
    return data
  },
  async sendMessage(threadId, body) {
    const { data } = await api.post(`/requests/chats/${threadId}/messages/`, { body })
    return data
  },
}
