import { Navigate, Route, Routes } from 'react-router-dom'
import { PublicLayout } from '../layouts/PublicLayout'
import { AboutPage } from '../pages/AboutPage'
import { AdminDashboard } from '../pages/AdminDashboard'
import { AvailableFoodPage } from '../pages/AvailableFoodPage'
import { ContactPage } from '../pages/ContactPage'
import { DonorDashboard } from '../pages/DonorDashboard'
import { HomePage } from '../pages/HomePage'
import { HowItWorksPage } from '../pages/HowItWorksPage'
import { LoginPage } from '../pages/LoginPage'
import { ProfileSettingsPage } from '../pages/ProfileSettingsPage'
import { RecipientDashboard } from '../pages/RecipientDashboard'
import { RegisterPage } from '../pages/RegisterPage'
import { VolunteerDashboard } from '../pages/VolunteerDashboard'
import { GuestOnlyRoute, ProtectedRoute } from './ProtectedRoute'

export function AppRoutes() {
  return (
    <Routes>
      <Route
        element={
          <GuestOnlyRoute>
            <PublicLayout />
          </GuestOnlyRoute>
        }
      >
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/available-food" element={<AvailableFoodPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route
        path="/dashboard/donor"
        element={
          <ProtectedRoute allowedRoles={['donor']}>
            <DonorDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/recipient"
        element={
          <ProtectedRoute allowedRoles={['recipient']}>
            <RecipientDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/volunteer"
        element={
          <ProtectedRoute allowedRoles={['volunteer']}>
            <VolunteerDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute allowedRoles={['donor', 'recipient', 'volunteer', 'admin']}>
            <ProfileSettingsPage />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
