import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { extractErrorMessage } from '../services/api'
import { dashboardService } from '../services/dashboardService'
import { LoadingSpinner } from './LoadingSpinner'
import { DietaryBadge, StatusBadge } from './StatusBadge'

export function AdminAIRecommendations({ onMatchApproved }) {
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({ active_listings: [], selected_result: null })
  const [selectedListingId, setSelectedListingId] = useState('')
  const [radiusKm, setRadiusKm] = useState('25')
  const [quantities, setQuantities] = useState({})
  const [fulfillments, setFulfillments] = useState({})
  const [approvingId, setApprovingId] = useState(null)
  const [showExcluded, setShowExcluded] = useState(false)

  const loadRecommendations = useCallback(async (listingIdParam, radiusParam) => {
    setLoading(true)
    try {
      const params = { radius_km: radiusParam }
      if (listingIdParam) params.listing_id = listingIdParam
      const res = await dashboardService.getAIRecommendations(params)
      setData(res)
      if (!listingIdParam && res.selected_result?.donation?.listing_id) {
        setSelectedListingId(String(res.selected_result.donation.listing_id))
      }
      const nextQty = {}
      const nextFul = {}
      ;(res.selected_result?.recommendations || []).forEach((rec) => {
        nextQty[rec.recipient_id] = rec.recommended_allocation
        nextFul[rec.recipient_id] = 'self_pickup'
      })
      setQuantities(nextQty)
      setFulfillments(nextFul)
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to compute AI recommendations.'), 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    loadRecommendations(selectedListingId, radiusKm)
  }, [selectedListingId, radiusKm, loadRecommendations])

  const handleApproveMatch = async (rec) => {
    const listingId = data.selected_result?.donation?.listing_id
    if (!listingId) return
    const qty = Number(quantities[rec.recipient_id] || rec.recommended_allocation)
    const fulfillment = fulfillments[rec.recipient_id] || 'self_pickup'

    setApprovingId(rec.recipient_id)
    try {
      const res = await dashboardService.approveAIMatch({
        listing_id: listingId,
        recipient_id: rec.recipient_id,
        allocated_quantity: qty,
        fulfillment_type: fulfillment,
      })
      const ch = res.notification_channels || {}
      const chSummary = [
        ch.in_app ? 'In-App' : null,
        ch.email_sent ? 'Email' : null,
        ch.sms_dispatched ? 'SMS' : null,
      ]
        .filter(Boolean)
        .join(' + ')
      showToast(
        `${res.message}${chSummary ? ` (${chSummary} sent)` : ''}`
      )
      await loadRecommendations(selectedListingId, radiusKm)
      if (onMatchApproved) onMatchApproved()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setApprovingId(null)
    }
  }

  const result = data.selected_result
  const donation = result?.donation
  const recommendations = result?.recommendations || []
  const ineligible = result?.ineligible_organizations || []

  return (
    <div className="space-y-6">
      {/* Selector & Filter Controls */}
      <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#166534]">
            <Sparkles className="h-4 w-4 text-[#F59E0B]" />
            Pandas + Geopy + Scikit-learn Matching Engine
          </span>
          <h2 className="mt-1 text-xl font-extrabold text-[#1E293B]">
            AI Donation Analysis &amp; Recipient Ranking
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Mandatory safety deadline &amp; dietary compatibility checks are enforced before weighted ranking
            (Urgency 40% • Distance 25% • Quantity 20% • Compatibility 15%).
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
          <div className="min-w-[240px]">
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Active Donation
            </label>
            <select
              value={selectedListingId}
              onChange={(e) => setSelectedListingId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
            >
              {data.active_listings.length === 0 ? (
                <option value="">No active donations</option>
              ) : (
                data.active_listings.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} ({l.available_quantity} {l.unit} • {l.dietary_type})
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="w-full sm:w-40">
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              Geopy Radius
            </label>
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
            >
              <option value="10">Within 10 km</option>
              <option value="25">Within 25 km</option>
              <option value="50">Within 50 km</option>
              <option value="100">Within 100 km</option>
              <option value="500">All (500 km)</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Analyzing donation and ranking nearby recipients..." />
      ) : !donation ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
          No active surplus food donations are currently available for AI matching.
        </div>
      ) : (
        <>
          {/* Step 2: Pandas Donation Completeness & Safe Window Analysis */}
          <div className="rounded-2xl border border-emerald-100 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <DietaryBadge type={donation.dietary_type} />
                <StatusBadge status={donation.status} />
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-[#166534]">
                  {donation.is_complete ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  )}
                  Info Completeness: {donation.completeness_score}%
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                    donation.is_safe_for_consumption
                      ? 'bg-emerald-50 border-emerald-200 text-[#166534]'
                      : 'bg-red-50 border-red-200 text-red-700'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {donation.safety_urgency_label} ({donation.remaining_safe_hours}h left)
                </span>
              </div>

              {donation.openstreetmap_url && (
                <a
                  href={donation.openstreetmap_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#166534] hover:underline"
                >
                  View Pickup Pin on OpenStreetMap
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl bg-[#F8FAF7] p-3.5 border border-emerald-100">
                <p className="text-[11px] font-bold uppercase text-slate-500">Donation</p>
                <p className="mt-1 font-extrabold text-[#1E293B]">{donation.title}</p>
                <p className="text-xs text-slate-500">by {donation.donor_name}</p>
              </div>
              <div className="rounded-xl bg-[#F8FAF7] p-3.5 border border-emerald-100">
                <p className="text-[11px] font-bold uppercase text-slate-500">Available Supply</p>
                <p className="mt-1 text-lg font-extrabold text-[#166534]">
                  {donation.available_quantity} / {donation.total_quantity} {donation.unit}
                </p>
                <p className="text-xs text-slate-500">
                  Accepts: {donation.suitable_recipient_requirements?.compatible_dietary_preferences?.join(', ')}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAF7] p-3.5 border border-emerald-100">
                <p className="text-[11px] font-bold uppercase text-slate-500">Prep &amp; Deadline</p>
                <p className="mt-1 text-xs text-slate-700">
                  <strong>Prepared:</strong>{' '}
                  {donation.prepared_at ? new Date(donation.prepared_at).toLocaleString() : '—'}
                </p>
                <p className="text-xs text-slate-700 mt-0.5">
                  <strong>Deadline:</strong>{' '}
                  {donation.expires_at ? new Date(donation.expires_at).toLocaleString() : '—'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAF7] p-3.5 border border-emerald-100">
                <p className="text-[11px] font-bold uppercase text-slate-500">Pickup Location</p>
                <p className="mt-1 text-xs font-medium text-slate-700 flex items-start gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#166534] shrink-0 mt-0.5" />
                  <span>{donation.pickup_address}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Step 3, 4 & 5: Ranked Recommended Organisations */}
          <div className="rounded-2xl border border-emerald-100 bg-white shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-2 bg-[#F8FAF7]">
              <h3 className="font-bold text-[#1E293B]">
                Recommended Recipient Organisations ({recommendations.length})
              </h3>
              <span className="text-xs font-semibold text-slate-500">
                Weights: Urgency 40% • Distance 25% • Quantity 20% • Compatibility 15%
              </span>
            </div>

            {recommendations.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No eligible recipients found within {radiusKm} km that satisfy all mandatory food
                compatibility and safe deadline checks. Try expanding the radius or verify recipient
                GPS coordinates.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recommendations.map((rec) => (
                  <div
                    key={rec.recipient_id}
                    className="p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:bg-emerald-50/20 transition"
                  >
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#166534] text-xs font-extrabold text-white">
                          #{rec.rank}
                        </span>
                        <h4 className="text-base font-extrabold text-[#1E293B]">
                          {rec.organization_name}
                        </h4>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                          {rec.entity_type}
                        </span>
                        {rec.is_verified ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534]">
                            <ShieldCheck className="h-4 w-4 text-[#22C55E]" />
                            Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Unverified
                          </span>
                        )}
                        <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-extrabold text-[#166534]">
                          Score: {rec.priority_score}%
                        </span>
                        {rec.existing_request_status && (
                          <StatusBadge status={rec.existing_request_status} />
                        )}
                      </div>

                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                        <span>
                          <strong>Meals Needed:</strong> {rec.meals_needed} {donation.unit}
                          {!rec.has_explicit_people_count && ' (est.)'}
                        </span>
                        <span>
                          <strong>Distance:</strong> {rec.distance_km} km (~{rec.estimated_transit_minutes} min)
                        </span>
                        <span>
                          <strong>Urgency:</strong>{' '}
                          <span className="capitalize font-semibold">{rec.urgency_level}</span>
                        </span>
                        <span>
                          <strong>Dietary Pref:</strong> {rec.dietary_preference.replace(/_/g, '-')}
                        </span>
                        <a
                          href={rec.openstreetmap_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#166534] hover:underline"
                        >
                          Map Pin
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>

                      {/* 4-Factor Score Breakdown */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 max-w-2xl">
                        <div className="rounded-lg bg-[#F8FAF7] px-2.5 py-1.5 text-[11px]">
                          <span className="text-slate-500 block">Urgency (40%)</span>
                          <strong className="text-[#1E293B]">{rec.urgency_score}%</strong>
                        </div>
                        <div className="rounded-lg bg-[#F8FAF7] px-2.5 py-1.5 text-[11px]">
                          <span className="text-slate-500 block">Distance (25%)</span>
                          <strong className="text-[#1E293B]">{rec.distance_score}%</strong>
                        </div>
                        <div className="rounded-lg bg-[#F8FAF7] px-2.5 py-1.5 text-[11px]">
                          <span className="text-slate-500 block">Quantity (20%)</span>
                          <strong className="text-[#1E293B]">{rec.quantity_score}%</strong>
                        </div>
                        <div className="rounded-lg bg-[#F8FAF7] px-2.5 py-1.5 text-[11px]">
                          <span className="text-slate-500 block">Compatibility (15%)</span>
                          <strong className="text-[#1E293B]">{rec.compatibility_score}%</strong>
                        </div>
                      </div>

                      <p className="text-xs text-slate-500">
                        <strong>Reason:</strong> {rec.reason}
                      </p>
                    </div>

                    {/* Approve Match Controls */}
                    <div className="flex flex-col sm:flex-row xl:flex-col gap-2 shrink-0 xl:w-64">
                      {['approved', 'completed'].includes(rec.existing_request_status) ? (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-center text-xs font-bold text-[#166534]">
                          Already Approved{' '}
                          {rec.recipient_confirmed ? '• Confirmed by Recipient' : '• Awaiting Confirmation'}
                        </div>
                      ) : (
                        <>
                          <div className="flex gap-2">
                            <input
                              type="number"
                              min={1}
                              max={donation.available_quantity}
                              value={quantities[rec.recipient_id] ?? rec.recommended_allocation}
                              onChange={(e) =>
                                setQuantities((p) => ({ ...p, [rec.recipient_id]: e.target.value }))
                              }
                              className="w-24 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                              title="Allocated quantity"
                            />
                            <select
                              value={fulfillments[rec.recipient_id] || 'self_pickup'}
                              onChange={(e) =>
                                setFulfillments((p) => ({ ...p, [rec.recipient_id]: e.target.value }))
                              }
                              className="flex-1 rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold"
                            >
                              <option value="self_pickup">Self Pickup</option>
                              <option value="delivery">Volunteer Delivery</option>
                            </select>
                          </div>
                          <button
                            type="button"
                            disabled={approvingId === rec.recipient_id}
                            onClick={() => handleApproveMatch(rec)}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532d] disabled:opacity-60 cursor-pointer"
                          >
                            {fulfillments[rec.recipient_id] === 'delivery' ? (
                              <Truck className="h-3.5 w-3.5" />
                            ) : (
                              <Mail className="h-3.5 w-3.5" />
                            )}
                            {approvingId === rec.recipient_id
                              ? 'Approving...'
                              : 'Approve Match & Notify'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Mandatory Eligibility Exclusions */}
          {ineligible.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <button
                type="button"
                onClick={() => setShowExcluded((v) => !v)}
                className="flex w-full items-center justify-between text-left text-sm font-bold text-slate-700 cursor-pointer"
              >
                <span>
                  Filtered / Ineligible Organisations ({ineligible.length}) — Mandatory Gates &amp; Radius
                </span>
                <span className="text-xs text-[#166534] underline">
                  {showExcluded ? 'Hide' : 'Show Reasons'}
                </span>
              </button>
              {showExcluded && (
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                  {ineligible.map((item) => (
                    <div
                      key={item.recipient_id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-bold text-slate-700">
                        {item.organization_name} ({item.entity_type})
                      </span>
                      <span className="text-red-600 font-medium">{item.reason}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
