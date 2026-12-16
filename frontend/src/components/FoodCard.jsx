import { Clock, MapPin, ShieldCheck, Star, Utensils } from 'lucide-react'
import { DietaryBadge, StatusBadge } from './StatusBadge'

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80'

function formatRemaining(seconds) {
  if (seconds <= 0) return 'Expired'
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24)
    return `${days}d ${hrs % 24}h left`
  }
  if (hrs > 0) return `${hrs}h ${mins}m left`
  return `${mins}m left`
}

export function FoodCard({ listing, onSelect, actionLabel = 'View & Request' }) {
  const imageUrl = listing.images?.[0]?.url || FALLBACK_IMAGE
  const pct =
    listing.total_quantity > 0
      ? Math.round((listing.available_quantity / listing.total_quantity) * 100)
      : 0

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-emerald-100/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative h-48 w-full overflow-hidden bg-slate-100">
        <img
          src={imageUrl}
          alt={listing.title}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <DietaryBadge type={listing.dietary_type} />
          <StatusBadge status={listing.status} />
        </div>
        {listing.distance_km != null && (
          <div className="absolute bottom-3 right-3 rounded-full bg-slate-900/80 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
            {listing.distance_km} km away
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 capitalize font-medium text-[#166534]">
            <Utensils className="h-3.5 w-3.5" />
            {listing.category.replace(/_/g, ' ')}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-amber-700">
            <Clock className="h-3.5 w-3.5" />
            {formatRemaining(listing.time_remaining_seconds)}
          </span>
        </div>

        <h3 className="mt-2 text-lg font-bold text-[#1E293B] line-clamp-1">{listing.title}</h3>
        <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 flex-1">{listing.description}</p>

        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-600">Available Quantity</span>
            <span className="text-[#166534]">
              {listing.available_quantity} / {listing.total_quantity} {listing.unit}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
            <div
              className="h-full rounded-full bg-[#22C55E] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
          <div className="flex items-center gap-1.5 min-w-0">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
            <span className="truncate">{listing.city || listing.pickup_address}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {listing.donor_verified && (
              <ShieldCheck className="h-4 w-4 text-[#22C55E]" title="Verified Donor" />
            )}
            {listing.donor_rating != null && (
              <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {listing.donor_rating}
              </span>
            )}
          </div>
        </div>

        {onSelect && (
          <button
            type="button"
            onClick={() => onSelect(listing)}
            className="mt-4 w-full rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#14532d] cursor-pointer"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </article>
  )
}
