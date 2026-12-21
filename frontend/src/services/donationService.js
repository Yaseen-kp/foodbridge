import api from './api'

export const donationService = {
  async getListings(params = {}) {
    const { data } = await api.get('/donations/listings/', { params })
    return data
  },
  async getListing(id) {
    const { data } = await api.get(`/donations/listings/${id}/`)
    return data
  },
  async getMyListings(params = {}) {
    const { data } = await api.get('/donations/my-listings/', { params })
    return data
  },
  async createListing(formData) {
    const { data } = await api.post('/donations/listings/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data
  },
  async updateListing(id, payload) {
    const isFormData = payload instanceof FormData
    const { data } = await api.patch(`/donations/listings/${id}/`, payload, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined,
    })
    return data
  },
  async deleteListing(id) {
    const { data } = await api.delete(`/donations/listings/${id}/`)
    return data
  },
  async deleteImage(imageId) {
    const { data } = await api.delete(`/donations/images/${imageId}/`)
    return data
  },
  async getDonorHistory() {
    const { data } = await api.get('/donations/donor/history/')
    return data
  },
  async reverseGeocode(lat, lng) {
    const { data } = await api.get('/donations/reverse-geocode/', {
      params: { lat, lng },
    })
    return data
  },
  async getNearbyRecipients(listingId, params = {}) {
    const { data } = await api.get(`/donations/listings/${listingId}/nearby-recipients/`, {
      params,
    })
    return data
  },
  async informRecipient(listingId, payload) {
    const { data } = await api.post(`/donations/listings/${listingId}/inform-recipient/`, payload)
    return data
  },
}

export function getBrowserLocationWithAddress() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))
        try {
          const geo = await donationService.reverseGeocode(lat, lng)
          resolve({
            lat,
            lng,
            address: geo.address || '',
            city: geo.city || '',
          })
        } catch {
          resolve({ lat, lng, address: '', city: '' })
        }
      },
      (err) => reject(err),
      { enableHighAccuracy: true, timeout: 10000 }
    )
  })
}
