import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { LayoutDashboard, Leaf, LogOut, Menu, User, UserCog, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { getWorkspaceMeta } from '../routes/rolePaths'
import { NotificationBell } from './NotificationBell'

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const workspace = getWorkspaceMeta(user?.role)
  const dashboardPath = workspace.path

  const publicNavLinks = [
    { to: '/', label: 'Home' },
    { to: '/available-food', label: 'Available Food' },
    { to: '/how-it-works', label: 'How It Works' },
    { to: '/about', label: 'About Us' },
    { to: '/contact', label: 'Contact' },
  ]

  const appNavLinks = [
    { to: dashboardPath, label: workspace.navLabel, icon: LayoutDashboard },
    { to: '/profile', label: 'Profile & Verification', icon: UserCog },
  ]

  const handleLogout = () => {
    logout()
    setMobileOpen(false)
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-100 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link
          to={isAuthenticated ? dashboardPath : '/'}
          className="flex items-center gap-2.5"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#166534] text-white shadow-sm">
            <Leaf className="h-5 w-5" />
          </span>
          <div>
            <span className="block text-lg font-extrabold tracking-tight text-[#166534]">
              FOOD BRIDGE
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-widest text-slate-400">
              {isAuthenticated ? workspace.subtitle : 'Surplus Redistribution'}
            </span>
          </div>
        </Link>

        {isAuthenticated ? (
          <nav className="hidden lg:flex items-center gap-2">
            {appNavLinks.map((link) => {
              const Icon = link.icon
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-emerald-50 text-[#166534]'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-[#166534]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {link.label}
                </NavLink>
              )
            })}
          </nav>
        ) : (
          <nav className="hidden lg:flex items-center gap-7">
            {publicNavLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  `text-sm font-semibold transition ${
                    isActive ? 'text-[#166534]' : 'text-slate-600 hover:text-[#166534]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        )}

        <div className="hidden lg:flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <NotificationBell />
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <User className="h-4 w-4 text-[#166534]" />
                <span>{user?.profile?.full_name?.split(' ')[0] || user?.username}</span>
                <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#166534]">
                  {user?.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
                title="Logout"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50 hover:text-[#166534] transition"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#14532d] transition"
              >
                Join Food Bridge
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          {isAuthenticated && <NotificationBell />}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 cursor-pointer"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-100 bg-white px-4 py-4 space-y-2 shadow-lg">
          {isAuthenticated ? (
            <>
              <div className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-3.5 py-2.5 mb-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#1E293B]">
                    {user?.profile?.full_name || user?.username}
                  </p>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#166534]">
                    {workspace.subtitle}
                  </p>
                </div>
              </div>
              {appNavLinks.map((link) => {
                const Icon = link.icon
                return (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                        isActive
                          ? 'bg-[#166534] text-white'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {link.label}
                  </NavLink>
                )
              })}
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </div>
            </>
          ) : (
            <>
              {publicNavLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                      isActive
                        ? 'bg-emerald-50 text-[#166534]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
              <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Join Food Bridge
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </header>
  )
}
