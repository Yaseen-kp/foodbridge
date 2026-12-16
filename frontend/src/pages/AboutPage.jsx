import { useEffect, useState } from 'react'
import { Heart, Leaf, ShieldCheck, Users } from 'lucide-react'
import { dashboardService } from '../services/dashboardService'

export function AboutPage() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    dashboardService.getPublicStats().then(setStats).catch(() => {})
  }, [])

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
      <div className="grid gap-10 lg:grid-cols-2 items-center">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#166534]">
            About Food Bridge
          </span>
          <h1 className="mt-2 text-4xl font-extrabold text-[#1E293B]">
            Turning Food Surplus Into Community Nourishment
          </h1>
          <p className="mt-4 text-slate-600 leading-relaxed">
            Food Bridge was built around a simple truth: hunger is rarely a scarcity problem—it is
            a coordination problem. When caterers, restaurants, event hosts, and households have
            wholesome surplus food, local orphanages, student hostels, and NGOs are often only
            kilometers away.
          </p>
          <p className="mt-3 text-slate-600 leading-relaxed">
            By pairing real-time expiry tracking, transactional quantity reservation, OpenStreetMap
            discovery, and organization verification, Food Bridge makes local food rescue safe,
            dignified, and measurable.
          </p>
        </div>
        <div className="overflow-hidden rounded-3xl border border-emerald-100 bg-white p-3 shadow-sm">
          <img
            src="https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=1000&q=80"
            alt="Community meal support"
            className="h-80 w-full rounded-2xl object-cover"
          />
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            icon: Leaf,
            title: 'Zero Food Waste',
            desc: 'Rescue edible surplus meals before expiration windows close.',
          },
          {
            icon: ShieldCheck,
            title: 'Verified Trust',
            desc: 'Admins review orphanage, hostel, and NGO credentials.',
          },
          {
            icon: Users,
            title: 'Local First',
            desc: 'GPS-based matching keeps pickups fast and food fresh.',
          },
          {
            icon: Heart,
            title: 'Full Accountability',
            desc: 'Ratings, pickup codes, and moderation safeguard quality.',
          },
        ].map((v) => {
          const Icon = v.icon
          return (
            <div
              key={v.title}
              className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-[#166534]">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-bold text-[#1E293B]">{v.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{v.desc}</p>
            </div>
          )
        })}
      </div>

      {stats && (
        <div className="rounded-3xl bg-[#166534] p-8 sm:p-10 text-white grid gap-6 sm:grid-cols-3 text-center">
          <div>
            <p className="text-3xl font-extrabold">{stats.total_donors}</p>
            <p className="mt-1 text-xs uppercase tracking-wider text-emerald-200">Active Donors</p>
          </div>
          <div>
            <p className="text-3xl font-extrabold">{stats.total_recipients}</p>
            <p className="mt-1 text-xs uppercase tracking-wider text-emerald-200">
              Registered Recipients
            </p>
          </div>
          <div>
            <p className="text-3xl font-extrabold">{stats.meals_redistributed}</p>
            <p className="mt-1 text-xs uppercase tracking-wider text-emerald-200">
              Meals & Units Shared
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
