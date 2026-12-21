import { Navigate } from 'react-router-dom'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { useAuth } from '../context/AuthContext'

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
    const redirect =
      user.role === 'admin'
        ? '/dashboard/admin'
        : user.role === 'recipient'
          ? '/dashboard/recipient'
          : user.role === 'volunteer'
            ? '/dashboard/volunteer'
            : '/dashboard/donor'
    return <Navigate to={redirect} replace />
  }

  return children
}
