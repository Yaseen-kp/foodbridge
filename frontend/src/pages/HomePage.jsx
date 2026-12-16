import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  HeartHandshake,
  MapPin,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react'
import { FoodCard } from '../components/FoodCard'
import { FoodDetailModal } from '../components/FoodDetailModal'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { useAuth } from '../context/AuthContext'
import { dashboardService } from '../services/dashboardService'
import { donationService } from '../services/donationService'

export function HomePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isDonor = user?.role === 'donor'

  const [stats, setStats] = useState(null)
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedListing, setSelectedListing] = useState(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [statsRes, listingsRes] = await Promise.all([
        dashboardService.getPublicStats(),
        isDonor
          ? donationService.getMyListings()
          : donationService.getListings({ sort: 'newest' }),
      ])
      setStats(statsRes)
      const list = Array.isArray(listingsRes) ? listingsRes : listingsRes.results || []
      setListings(list.slice(0, 6))
    } catch {
      // handled gracefully
    } finally {
      setLoading(false)
    }
  }, [isDonor])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const impactCards = [
    {
      label: 'Meals & Units Redistributed',
      value: stats?.meals_redistributed ?? 0,
      icon: UtensilsCrossed,
      color: 'text-[#166534] bg-emerald-100',
    },
    {
      label: 'Active Surplus Listings',
      value: stats?.active_listings ?? 0,
      icon: Clock,
      color: 'text-amber-700 bg-amber-100',
    },
    {
      label: 'Verified Organizations',
      value: stats?.verified_organizations ?? 0,
      icon: ShieldCheck,
      color: 'text-emerald-700 bg-emerald-100',
    },
    {
      label: 'Completed Pickups',
      value: stats?.completed_donations ?? 0,
      icon: HeartHandshake,
      color: 'text-[#166534] bg-green-100',
    },
  ]

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#166534] via-[#14532d] to-[#0f3d21] text-white">
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#22C55E_1px,transparent_1px)] [background-size:24px_24px]" />
        <div className="relative mx-auto max-w-7xl px-4 py-10 sm:py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-8 sm:gap-12 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
                Zero-Waste Community Food Network
              </span>
              <h1 className="mt-5 text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.12]">
                Bridge Surplus Food to Empty Plates.
              </h1>
              <p className="mt-4 sm:mt-5 max-w-xl text-sm sm:text-lg text-emerald-100/90 leading-relaxed">
                Food Bridge connects restaurants, caterers, event organizers, and households with
                nearby orphanages, hostels, NGOs, and individuals—moving fresh surplus food before
                it expires.
              </p>
              <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row flex-wrap gap-3">
                {isDonor ? (
                  <>
                    <Link
                      to="/dashboard/donor"
                      className="inline-flex w-full sm:w-auto min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#22C55E] px-6 py-3 text-sm font-bold text-[#0f3d21] shadow-lg transition hover:bg-emerald-400"
                    >
                      Donate Surplus Food
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/dashboard/donor"
                      className="inline-flex w-full sm:w-auto min-h-[46px] items-center justify-center gap-2 rounded-xl border border-emerald-300/40 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20"
                    >
                      Manage My Donations
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to="/available-food"
                      className="inline-flex w-full sm:w-auto min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#22C55E] px-6 py-3 text-sm font-bold text-[#0f3d21] shadow-lg transition hover:bg-emerald-400"
                    >
                      Browse Available Food
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/register"
                      className="inline-flex w-full sm:w-auto min-h-[46px] items-center justify-center gap-2 rounded-xl border border-emerald-300/40 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20"
                    >
                      Donate Surplus Food
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="relative">
              <div className="overflow-hidden rounded-3xl border border-white/15 bg-white/10 p-3 backdrop-blur shadow-2xl">
                <img
                  src="https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=1000&q=80"
                  alt="Community surplus food sharing"
                  className="h-72 sm:h-96 w-full rounded-2xl object-cover"
                />
              </div>
              <div className="mt-4 sm:mt-0 sm:absolute sm:-bottom-5 sm:left-6 rounded-2xl border border-emerald-100 bg-white px-5 py-3.5 text-[#1E293B] shadow-xl">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-[#166534]">
                    <MapPin className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Live Map Discovery</p>
                    <p className="text-sm font-bold text-[#166534]">
                      Real-time GPS & Expiry Tracking
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Impact Statistics */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {impactCards.map((card) => {
            const Icon = card.icon
            return (
              <div
                key={card.label}
                className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm flex items-center gap-4"
              >
                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${card.color}`}>
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-[#1E293B]">
                    {stats ? card.value.toLocaleString() : '—'}
                  </p>
                  <p className="text-xs font-medium text-slate-500">{card.label}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Project Introduction */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-emerald-100 bg-white p-8 sm:p-12 shadow-sm grid gap-8 lg:grid-cols-2 items-center">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#166534]">
              Why Food Bridge
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-[#1E293B]">
              Every Meal Saved Strengthens Our Neighborhoods
            </h2>
            <p className="mt-4 text-slate-600 leading-relaxed">
              Tons of wholesome prepared food go unserved after events, hotel buffets, and daily
              restaurant service, while nearby orphanages, student hostels, and shelters search for
              reliable nutrition. Food Bridge makes surplus redistribution fast, transparent, and
              verifiable.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#22C55E] shrink-0" />
                Partial quantity claiming prevents overbooking with atomic inventory locking.
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#22C55E] shrink-0" />
                Automatic expiry checks ensure only fresh, safe food can be requested.
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#22C55E] shrink-0" />
                Admin verification badges build trust with orphanages, hostels, and NGOs.
              </li>
            </ul>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#F8FAF7] p-5 border border-emerald-100">
              <p className="text-sm font-bold text-[#166534]">For Donors</p>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Publish excess portions in 60 seconds with photos, prep & expiry times, and pickup
                pin. Approve requests and track your impact.
              </p>
            </div>
            <div className="rounded-2xl bg-[#F8FAF7] p-5 border border-emerald-100">
              <p className="text-sm font-bold text-[#166534]">For Recipients</p>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Discover nearby food on an interactive map, request exact quantities needed, get a
                pickup code, and rate your experience.
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50/70 p-5 border border-amber-100 sm:col-span-2">
              <p className="text-sm font-bold text-amber-900">Verified & Moderated</p>
              <p className="mt-1.5 text-xs text-amber-800/90 leading-relaxed">
                Platform administrators verify orphanages, hostels, and NGOs, monitor live requests,
                and resolve community reports promptly.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-widest text-[#166534]">
            Simple 3-Step Workflow
          </span>
          <h2 className="mt-2 text-3xl font-extrabold text-[#1E293B]">How Food Bridge Works</h2>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'List Surplus Food',
              desc: 'Donors post meal details, dietary type, available quantity, expiry time, photos, and map coordinates.',
            },
            {
              step: '02',
              title: 'Discover & Request',
              desc: 'Nearby recipients filter by distance, category, or diet and request the exact portions they need.',
            },
            {
              step: '03',
              title: 'Approve & Collect',
              desc: 'Donors approve with a pickup code, quantities auto-update atomically, and completed pickups log impact.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-emerald-100 bg-white p-7 shadow-sm"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-sm font-extrabold text-[#166534]">
                {item.step}
              </span>
              <h3 className="mt-4 text-lg font-bold text-[#1E293B]">{item.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Food Listings */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#166534]">
              {isDonor ? 'Your Contributions' : 'Live Donations'}
            </span>
            <h2 className="mt-1 text-3xl font-extrabold text-[#1E293B]">
              {isDonor ? 'Your Published Donations' : 'Recent Available Food'}
            </h2>
          </div>
          <Link
            to={isDonor ? '/dashboard/donor' : '/available-food'}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#166534] hover:underline"
          >
            {isDonor ? 'Manage all your donations' : 'View all listings & map'}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner
            label={isDonor ? 'Loading your donations...' : 'Loading recent food listings...'}
          />
        ) : listings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
            {isDonor
              ? 'You have not published any food donations yet. Open your Donor Dashboard to create one!'
              : 'No active surplus listings right now. Check back soon or publish a donation!'}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((item) => (
              <FoodCard
                key={item.id}
                listing={item}
                actionLabel={isDonor ? 'Manage Donation' : 'View & Request'}
                onSelect={() =>
                  isDonor ? navigate('/dashboard/donor') : setSelectedListing(item)
                }
              />
            ))}
          </div>
        )}
      </section>

      {selectedListing && (
        <FoodDetailModal
          listing={selectedListing}
          onClose={() => setSelectedListing(null)}
          onRequested={fetchData}
        />
      )}
    </div>
  )
}
