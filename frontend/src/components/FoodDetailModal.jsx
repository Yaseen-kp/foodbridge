import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, MapPin, MessageCircle, ShieldCheck, Star, Truck, User, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { extractErrorMessage } from '../services/api'
import { requestService } from '../services/requestService'
import { EnquiryChatModal } from './EnquiryChatModal'
import { NearbyDonationsMap } from './LeafletMap'
import { DietaryBadge, StatusBadge } from './StatusBadge'

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80'

export function FoodDetailModal({ listing, onClose, onRequested }) {
  const { user, isAuthenticated } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [activeImg, setActiveImg] = useState(0)
  const [quantity, setQuantity] = useState(Math.min(10, listing.available_quantity || 1))
  const [message, setMessage] = useState('')
  const [fulfillmentType, setFulfillmentType] = useState('self_pickup')
  const [deliveryAddress, setDeliveryAddress] = useState(user?.profile?.address || '')
  const [submitting, setSubmitting] = useState(false)
  const [showEnquiryChat, setShowEnquiryChat] = useState(false)

  if (!listing) return null

  const images = listing.images?.length ? listing.images.map((i) => i.url) : [FALLBACK_IMAGE]
  const canRequest =
    !listing.is_expired &&
    listing.available_quantity > 0 &&
    ['available', 'partially_claimed'].includes(listing.status)

  const handleRequestSubmit = async (e) => {
    e.preventDefault()
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    setSubmitting(true)
    try {
      await requestService.createRequest({
        listing_id: listing.id,
        requested_quantity: Number(quantity),
        message,
        fulfillment_type: fulfillmentType,
        delivery_address: fulfillmentType === 'delivery' ? deliveryAddress : '',
      })
      showToast(
        fulfillmentType === 'delivery'
          ? 'Delivery order placed! Donor and nearby volunteers have been notified.'
          : 'Food request sent! Donor has been notified.'
      )
      onRequested?.()
      onClose()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4 backdrop-blur-xs">
      <div className="relative max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 sm:right-4 sm:top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-slate-600 shadow hover:bg-slate-100 cursor-pointer"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="bg-slate-50 p-4 sm:p-5 flex flex-col gap-3">
            <div className="h-52 sm:h-64 overflow-hidden rounded-2xl bg-slate-200">
              <img
                src={images[activeImg] || FALLBACK_IMAGE}
                alt={listing.title}
                className="h-full w-full object-cover"
              />
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.map((url, idx) => (
                  <button
                    key={url + idx}
                    type="button"
                    onClick={() => setActiveImg(idx)}
                    className={`h-14 w-16 shrink-0 overflow-hidden rounded-lg border-2 cursor-pointer ${
                      activeImg === idx ? 'border-[#166534]' : 'border-transparent opacity-70'
                    }`}
                  >
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <div className="mt-1">
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Pickup Location Map
              </p>
              <NearbyDonationsMap listings={[listing]} height="180px" />
            </div>
          </div>

          <div className="p-4 sm:p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap gap-2 pr-10">
                <DietaryBadge type={listing.dietary_type} />
                <StatusBadge status={listing.status} />
              </div>

              <h2 className="mt-3 text-xl sm:text-2xl font-bold text-[#1E293B]">{listing.title}</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{listing.description}</p>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-[#F8FAF7] p-3.5 text-xs">
                <div>
                  <span className="text-slate-500">Available</span>
                  <p className="mt-0.5 text-sm font-bold text-[#166534]">
                    {listing.available_quantity} / {listing.total_quantity} {listing.unit}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Category</span>
                  <p className="mt-0.5 text-sm font-semibold capitalize text-[#1E293B]">
                    {listing.category.replace(/_/g, ' ')}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Prepared At</span>
                  <p className="mt-0.5 font-medium text-slate-700">
                    {new Date(listing.prepared_at).toLocaleString()}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Expires At</span>
                  <p className="mt-0.5 font-medium text-amber-700">
                    {new Date(listing.expires_at).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2 text-sm text-slate-700">
                <div className="flex items-start gap-2">
                  <User className="h-4 w-4 mt-0.5 text-[#166534] shrink-0" />
                  <div>
                    <span className="font-semibold">
                      {listing.donor_organization || listing.donor_name}
                    </span>
                    {listing.donor_verified && (
                      <ShieldCheck className="ml-1.5 inline h-4 w-4 text-[#22C55E]" />
                    )}
                    {listing.donor_rating != null && (
                      <span className="ml-2 inline-flex items-center gap-0.5 text-xs font-semibold text-amber-600">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {listing.donor_rating} ({listing.donor_rating_count})
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 mt-0.5 text-[#166534] shrink-0" />
                  <span>{listing.pickup_address}</span>
                </div>
                {listing.pickup_instructions && (
                  <div className="flex items-start gap-2 text-xs text-slate-500">
                    <Clock className="h-4 w-4 mt-0.5 shrink-0" />
                    <span>Note: {listing.pickup_instructions}</span>
                  </div>
                )}
              </div>
            </div>

            {user?.role === 'donor' ? null : canRequest ? (
              user?.role === 'recipient' || !isAuthenticated ? (
                <div className="border-t border-slate-100 pt-4 space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isAuthenticated) {
                        navigate('/login')
                        return
                      }
                      setShowEnquiryChat(true)
                    }}
                    className="inline-flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2 text-sm font-semibold text-[#166534] hover:bg-emerald-100 transition cursor-pointer"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {isAuthenticated ? 'Ask Donor (Enquiry Chat)' : 'Login to Enquire with Donor'}
                  </button>

                  <form onSubmit={handleRequestSubmit} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                        Collection Option
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setFulfillmentType('self_pickup')}
                          className={`min-h-[40px] rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                            fulfillmentType === 'self_pickup'
                              ? 'border-[#166534] bg-emerald-50 text-[#166534]'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          Self Pickup
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFulfillmentType('delivery')
                            if (!deliveryAddress && user?.profile?.address) {
                              setDeliveryAddress(user.profile.address)
                            }
                          }}
                          className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                            fulfillmentType === 'delivery'
                              ? 'border-[#166534] bg-emerald-50 text-[#166534]'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <Truck className="h-3.5 w-3.5" />
                          Volunteer Delivery
                        </button>
                      </div>
                    </div>

                    {fulfillmentType === 'delivery' && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Delivery Address *
                        </label>
                        <input
                          type="text"
                          required
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="Where should the volunteer deliver the food?"
                          className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Quantity ({listing.unit})
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={listing.available_quantity}
                          value={quantity}
                          onChange={(e) => setQuantity(e.target.value)}
                          required
                          className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Pickup Message (optional)
                        </label>
                        <input
                          type="text"
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder="e.g. Will pick up in 30 mins"
                          className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[44px] rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14532d] disabled:opacity-60 cursor-pointer"
                    >
                      {!isAuthenticated
                        ? 'Login as Recipient to Request Food'
                        : submitting
                          ? 'Submitting Request...'
                          : 'Request Food Pickup'}
                    </button>
                  </form>
                </div>
              ) : (
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 text-center">
                  Signed in as <strong>{user.role}</strong>. Only recipient accounts can request food.
                </p>
              )
            ) : (
              <div className="rounded-xl bg-red-50 p-3 text-center text-xs font-semibold text-red-700">
                This food listing is expired or fully claimed and cannot be requested.
              </div>
            )}
          </div>
        </div>
      </div>

      {showEnquiryChat && (
        <EnquiryChatModal
          listingId={listing.id}
          title={listing.title}
          onClose={() => setShowEnquiryChat(false)}
        />
      )}
    </div>
  )
}
