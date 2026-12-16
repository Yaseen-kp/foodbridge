import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { authService } from '../services/authService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('fb_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(true)

  const persistAuth = useCallback((access, refresh, userData) => {
    if (access) localStorage.setItem('fb_access_token', access)
    if (refresh) localStorage.setItem('fb_refresh_token', refresh)
    if (userData) {
      localStorage.setItem('fb_user', JSON.stringify(userData))
      setUser(userData)
    }
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('fb_access_token')
    localStorage.removeItem('fb_refresh_token')
    localStorage.removeItem('fb_user')
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('fb_access_token')
    if (!token) {
      setLoading(false)
      return null
    }
    try {
      const me = await authService.getMe()
      localStorage.setItem('fb_user', JSON.stringify(me))
      setUser(me)
      return me
    } catch {
      logout()
      return null
    } finally {
      setLoading(false)
    }
  }, [logout])

  useEffect(() => {
    refreshUser()
  }, [refreshUser])

  const login = async (credentials) => {
    const data = await authService.login(credentials)
    persistAuth(data.access, data.refresh, data.user)
    return data.user
  }

  const register = async (payload) => {
    const data = await authService.register(payload)
    persistAuth(data.access, data.refresh, data.user)
    return data.user
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
