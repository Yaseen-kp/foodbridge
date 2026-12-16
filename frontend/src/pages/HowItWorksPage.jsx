import { Link } from 'react-router-dom'
import { BellRing, CheckCircle2, MapPin, ShieldCheck, Truck, Utensils } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export function HowItWorksPage() {
  const { user } = useAuth()
  const isDonor = user?.role === 'donor'
  const donorSteps = [
    {
      icon: Utensils,
      title: '1. Post Surplus Food Details',
      desc: 'Add food name, veg/non-veg tag, category, available quantity, prep & expiry time, photos, and pickup address with GPS pin.',
    },
    {
      icon: BellRing,
      title: '2. Review Incoming Requests',
      desc: 'Receive instant notifications when verified orphanages, hostels, NGOs, or individuals request partial or full quantities.',
    },
    {
      icon: CheckCircle2,
      title: '3. Approve & Hand Off',
      desc: 'Approve requests to lock inventory atomically, share a pickup code, and mark pickups completed to grow your donation record.',
    },
  ]

  const recipientSteps = [
    {
      icon: MapPin,
      title: '1. Discover Nearby Food',
      desc: 'Use the interactive OpenStreetMap explorer and filters to locate fresh surplus meals within your pickup radius.',
    },
    {
      icon: ShieldCheck,
      title: '2. Request Exact Portions',
      desc: 'Request only the meals or kilograms your organization needs. Submit verification documents for trusted badge priority.',
    },
    {
      icon: Truck,
      title: '3. Pick Up & Rate',
      desc: 'Use the approved pickup code and map directions to collect food before expiry, then leave a hygiene and experience rating.',
    },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <span className="text-xs font-bold uppercase tracking-widest text-[#166534]">
          Platform Workflow
        </span>
        <h1 className="mt-2 text-4xl font-extrabold text-[#1E293B]">How Food Bridge Works</h1>
        <p className="mt-3 text-base text-slate-600 leading-relaxed">
          Designed for speed, safety, and zero overbooking—Food Bridge coordinates donors and
          recipients from listing creation through verified handoff.
        </p>
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-2">
        <div className="rounded-3xl border border-emerald-100 bg-white p-8 shadow-sm">
          <h2 className="text-xl font-bold text-[#166534]">For Food Donors</h2>
          <p className="mt-1 text-sm text-slate-500">
            Restaurants, caterers, event organizers & households
          </p>
          <div className="mt-6 space-y-6">
            {donorSteps.map((s) => {
              const Icon = s.icon
              return (
                <div key={s.title} className="flex gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#166534]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#1E293B]">{s.title}</h3>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-emerald-100 bg-white p-8 shadow-sm">
          <h2 className="text-xl font-bold text-[#166534]">For Food Recipients</h2>
          <p className="mt-1 text-sm text-slate-500">Orphanages, hostels, NGOs & individuals</p>
          <div className="mt-6 space-y-6">
            {recipientSteps.map((s) => {
              const Icon = s.icon
              return (
                <div key={s.title} className="flex gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-[#1E293B]">{s.title}</h3>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="mt-12 rounded-3xl bg-[#166534] p-8 sm:p-10 text-white flex flex-col sm:flex-row items-center justify-between gap-6">
        <div>
          <h3 className="text-2xl font-extrabold">Ready to start redistributing surplus food?</h3>
          <p className="mt-1 text-sm text-emerald-100">
            Create a free Donor or Recipient account in under a minute.
          </p>
        </div>
        <div className="flex gap-3">
          {isDonor ? (
            <Link
              to="/dashboard/donor"
              className="rounded-xl bg-[#22C55E] px-5 py-3 text-sm font-bold text-[#0f3d21] hover:bg-emerald-400"
            >
              Open Donor Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/register"
                className="rounded-xl bg-[#22C55E] px-5 py-3 text-sm font-bold text-[#0f3d21] hover:bg-emerald-400"
              >
                Get Started
              </Link>
              <Link
                to="/available-food"
                className="rounded-xl border border-white/30 px-5 py-3 text-sm font-bold text-white hover:bg-white/10"
              >
                Browse Food
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
