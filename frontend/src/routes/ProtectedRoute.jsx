import { Navigate } from 'react-router-dom'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { useAuth } from '../context/AuthContext'
import { getDashboardPath } from './rolePaths'

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading, isAuthenticated } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAF7]">
        <LoadingSpinner label="Verifying session..." />
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDashboardPath(user.role)} replace />
  }

  return children
}

export function GuestOnlyRoute({ children }) {
  const { user, loading, isAuthenticated } = useAuth()

  if (loading && !isAuthenticated && localStorage.getItem('fb_access_token')) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAF7]">
        <LoadingSpinner label="Loading workspace..." />
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to={getDashboardPath(user?.role)} replace />
  }

  return children
}
