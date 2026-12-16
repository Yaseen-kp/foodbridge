import { Link } from 'react-router-dom'
import { ShieldAlert, ShieldCheck, UserCog } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Navbar } from '../components/Navbar'

export function DashboardLayout({
  title,
  subtitle,
  actions,
  navItems = [],
  activeNav,
  onNavChange,
  children,
}) {
  const { user } = useAuth()
  const hasSidebar = navItems.length > 0 && typeof onNavChange === 'function'

  return (
    <div className="min-h-screen bg-[#F8FAF7] text-[#1E293B] flex flex-col">
      <Navbar />
      <div className="mx-auto w-full max-w-7xl flex-1 px-3 py-5 sm:px-6 sm:py-8 lg:px-8">
        {/* Header */}
        <div className="mb-5 sm:mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#1E293B] break-words">
                {title}
              </h1>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#166534]">
                {user?.role}
              </span>
              {user?.is_verified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-[#166534]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" />
                  Verified
                </span>
              ) : (
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  <span>Submit Verification Docs</span>
                </Link>
              )}
            </div>
            {subtitle && <p className="mt-1 text-xs sm:text-sm text-slate-600">{subtitle}</p>}
          </div>
          {actions && (
            <div className="flex flex-col xs:flex-row sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
              {actions}
            </div>
          )}
        </div>

        {/* Mobile & Tablet Horizontal Navigation Strip */}
        {hasSidebar && (
          <div className="lg:hidden mb-5 -mx-3 px-3 sm:mx-0 sm:px-0">
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
              {navItems.map((item) => {
                const Icon = item.icon
                const active = activeNav === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavChange(item.id)}
                    className={`inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#166534] text-white shadow-sm'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-emerald-50'
                    }`}
                  >
                    {Icon && <Icon className="h-4 w-4 shrink-0" />}
                    <span>{item.label}</span>
                    {item.badge != null && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                          active ? 'bg-white/20 text-white' : 'bg-emerald-100 text-[#166534]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Adaptive Desktop Sidebar + Main Content */}
        <div className={hasSidebar ? 'flex flex-col lg:flex-row gap-6 items-start' : ''}>
          {hasSidebar && (
            <aside className="hidden lg:flex lg:w-64 shrink-0 flex-col gap-2 rounded-2xl border border-emerald-100 bg-white p-3.5 shadow-sm sticky top-24">
              <p className="px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Workspace Navigation
              </p>
              {navItems.map((item) => {
                const Icon = item.icon
                const active = activeNav === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavChange(item.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#166534] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-emerald-50 hover:text-[#166534]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {Icon && <Icon className="h-4 w-4 shrink-0" />}
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge != null && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                          active ? 'bg-white/20 text-white' : 'bg-emerald-100 text-[#166534]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                )
              })}

              <div className="mt-2 border-t border-slate-100 pt-2">
                <Link
                  to="/profile"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-[#166534]"
                >
                  <UserCog className="h-4 w-4 shrink-0" />
                  <span>Profile & Verification</span>
                </Link>
              </div>
            </aside>
          )}

          <div className={hasSidebar ? 'w-full flex-1 min-w-0' : 'w-full'}>{children}</div>
        </div>
      </div>
    </div>
  )
}
