import { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  ClipboardList,
  Compass,
  ExternalLink,
  History,
  LocateFixed,
  MapPin,
  MessageCircle,
  MessageSquareWarning,
  Search,
  Star,
  XCircle,
} from 'lucide-react'
import { ComplaintModal } from '../components/ComplaintModal'
import { EnquiryChatBox } from '../components/EnquiryChatBox'
import { EnquiryChatModal } from '../components/EnquiryChatModal'
import { FoodCard } from '../components/FoodCard'
import { FoodDetailModal } from '../components/FoodDetailModal'
import { NearbyDonationsMap } from '../components/LeafletMap'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { RatingModal } from '../components/RatingModal'
import { StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { extractErrorMessage } from '../services/api'
import { chatService } from '../services/chatService'
import { complaintService } from '../services/complaintService'
import { donationService } from '../services/donationService'
import { requestService } from '../services/requestService'

export function RecipientDashboard() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [tab, setTab] = useState('discover')
  const [listings, setListings] = useState([])
  const [myRequests, setMyRequests] = useState([])
  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [dietaryType, setDietaryType] = useState('')
  const [category, setCategory] = useState('')
  const [radiusKm, setRadiusKm] = useState('25')
  const [userLocation, setUserLocation] = useState(() =>
    user?.profile?.latitude && user?.profile?.longitude
      ? { lat: Number(user.profile.latitude), lng: Number(user.profile.longitude) }
      : null
  )

  const [selectedListing, setSelectedListing] = useState(null)
  const [ratingRequest, setRatingRequest] = useState(null)
  const [showComplaintModal, setShowComplaintModal] = useState(false)
  const [unreadChats, setUnreadChats] = useState(0)
  const [chatTarget, setChatTarget] = useState(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const params = { sort: userLocation ? 'nearest' : 'newest' }
      if (search.trim()) params.search = search.trim()
      if (dietaryType) params.dietary_type = dietaryType
      if (category) params.category = category
      if (userLocation) {
        params.lat = userLocation.lat
        params.lng = userLocation.lng
        if (radiusKm) params.radius_km = radiusKm
      }

      const [listingsRes, requestsRes, complaintsRes, chatsRes] = await Promise.all([
        donationService.getListings(params),
        requestService.getMyRequests(),
        complaintService.getComplaints(),
        chatService.getThreads().catch(() => ({ total_unread: 0 })),
      ])
      setListings(listingsRes.results || [])
      setMyRequests(Array.isArray(requestsRes) ? requestsRes : requestsRes.results || [])
      setComplaints(complaintsRes.results || [])
      setUnreadChats(chatsRes.total_unread || 0)
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setLoading(false)
    }
  }, [search, dietaryType, category, radiusKm, userLocation, showToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleLocate = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        })
        showToast('GPS updated! Showing nearby donations.')
      },
      () => showToast('Unable to get GPS location.', 'info')
    )
  }

  const handleCancelRequest = async (id) => {
    if (!window.confirm('Cancel this food request?')) return
    try {
      await requestService.cancelRequest(id)
      showToast('Request cancelled.')
      loadData()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const handleConfirmRequest = async (id) => {
    try {
      await requestService.confirmRequest(id)
      showToast('Request confirmed! Use your pickup code before expiry.')
      loadData()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const handleConfirmDelivery = async (id) => {
    if (!window.confirm('Confirm that food has been collected/delivered?')) return
    try {
      await requestService.confirmDelivery(id)
      showToast('Delivery confirmed! Redistributed meals updated.')
      loadData()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const activeRequests = myRequests.filter((r) => ['pending', 'approved'].includes(r.status))
  const completedRequests = myRequests.filter((r) => r.status === 'completed')

  const recipientNavItems = [
    { id: 'discover', label: 'Nearby Food', icon: Compass, badge: listings.length },
    { id: 'requests', label: 'My Requests', icon: ClipboardList, badge: activeRequests.length || null },
    { id: 'chats', label: 'Enquiry Chats', icon: MessageCircle, badge: unreadChats || null },
    { id: 'history', label: 'Collection History', icon: History, badge: completedRequests.length },
    { id: 'complaints', label: 'My Reports', icon: MessageSquareWarning, badge: complaints.length },
  ]

  return (
    <DashboardLayout
      title="Recipient Dashboard"
      subtitle="Discover nearby surplus food, track pickup approvals, and share meal ratings."
      navItems={recipientNavItems}
      activeNav={tab}
      onNavChange={setTab}
      actions={
        <>
          <button
            type="button"
            onClick={() => setShowComplaintModal(true)}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <MessageSquareWarning className="h-4 w-4 text-amber-600" />
            Report Issue
          </button>
          <button
            type="button"
            onClick={handleLocate}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14532d] cursor-pointer"
          >
            <LocateFixed className="h-4 w-4" />
            Detect Nearby Food
          </button>
        </>
      }
    >
      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Nearby Available</p>
          <p className="mt-2 text-3xl font-extrabold text-[#166534]">{listings.length}</p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Active Requests</p>
          <p className="mt-2 text-3xl font-extrabold text-amber-600">{activeRequests.length}</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Completed Collections</p>
          <p className="mt-2 text-3xl font-extrabold text-[#22C55E]">{completedRequests.length}</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Verification</p>
          <p className="mt-2 text-lg font-extrabold text-[#1E293B]">
            {user?.is_verified ? 'Verified Organization' : 'Pending / Unverified'}
          </p>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading recipient dashboard..." />
      ) : (
        <>
          {tab === 'discover' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search meals, city..."
                    className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm"
                  />
                </div>
                <select
                  value={dietaryType}
                  onChange={(e) => setDietaryType(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="">All Dietary Types</option>
                  <option value="veg">Vegetarian</option>
                  <option value="non_veg">Non-Vegetarian</option>
                </select>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="">All Categories</option>
                  <option value="cooked_meals">Cooked Meals</option>
                  <option value="bakery">Bakery</option>
                  <option value="produce">Produce</option>
                  <option value="packaged">Packaged</option>
                  <option value="beverages">Beverages</option>
                  <option value="dairy">Dairy</option>
                </select>
                <select
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="">Any Distance</option>
                  <option value="5">Within 5 km</option>
                  <option value="10">Within 10 km</option>
                  <option value="25">Within 25 km</option>
                  <option value="50">Within 50 km</option>
                </select>
              </div>

              <NearbyDonationsMap
                listings={listings}
                userLocation={userLocation}
                radiusKm={radiusKm}
                onSelectListing={setSelectedListing}
                height="clamp(240px, 36vh, 340px)"
              />

              {listings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
                  No active surplus listings match your filters right now.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {listings.map((item) => (
                    <FoodCard key={item.id} listing={item} onSelect={setSelectedListing} />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'requests' && (
            <div className="space-y-4">
              {myRequests.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
                  You haven&apos;t requested any food yet.
                </div>
              ) : (
                myRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={req.status} />
                        {req.admin_recommended && (
                          <span className="rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                            AI Matched
                          </span>
                        )}
                        {req.recipient_confirmed && (
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-[#166534]">
                            Confirmed
                          </span>
                        )}
                        {req.fulfillment_type === 'delivery' && (
                          <StatusBadge status={req.delivery_status} />
                        )}
                        {req.pickup_code && (
                          <span className="rounded-lg bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-[#166534]">
                            Pickup Code: {req.pickup_code}
                          </span>
                        )}
                        <span className="text-xs text-slate-400">
                          {new Date(req.created_at).toLocaleString()}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-[#1E293B]">{req.listing_title}</h3>
                      <p className="text-sm text-slate-600">
                        Requested:{' '}
                        <strong className="text-[#166534]">
                          {req.requested_quantity} {req.listing_unit}
                        </strong>{' '}
                        from {req.donor_name}
                      </p>
                      {req.fulfillment_type === 'delivery' && (
                        <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-2.5 text-xs text-slate-700 space-y-0.5">
                          <p>
                            <strong>Volunteer Delivery:</strong>{' '}
                            {req.volunteer_name
                              ? `${req.volunteer_name}${req.volunteer_phone ? ` (${req.volunteer_phone})` : ''}`
                              : 'Awaiting volunteer acceptance'}
                          </p>
                          <p>
                            <strong>Drop-off Address:</strong> {req.delivery_address}
                          </p>
                        </div>
                      )}
                      {(req.status === 'approved' || req.status === 'completed') && (
                        <div className="mt-2 rounded-xl bg-[#F8FAF7] p-3 text-xs text-slate-700 space-y-1">
                          <p className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-[#166534]" />
                            <strong>Pickup Address:</strong> {req.pickup_address}
                          </p>
                          {req.listing_expires_at && (
                            <p>
                              <strong>Pickup Deadline:</strong>{' '}
                              {new Date(req.listing_expires_at).toLocaleString()}
                            </p>
                          )}
                          {req.pickup_instructions && (
                            <p>
                              <strong>Instructions:</strong> {req.pickup_instructions}
                            </p>
                          )}
                          {req.donor_phone && (
                            <p>
                              <strong>Donor Contact:</strong> {req.donor_phone}
                            </p>
                          )}
                          {req.donor_note && (
                            <p>
                              <strong>Donor Note:</strong> {req.donor_note}
                            </p>
                          )}
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${req.latitude}&mlon=${req.longitude}#map=16/${req.latitude}/${req.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-[#166534] hover:underline pt-1"
                          >
                            Open Pickup Location on OpenStreetMap
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {req.status === 'approved' && !req.recipient_confirmed && (
                        <button
                          type="button"
                          onClick={() => handleConfirmRequest(req.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532d] cursor-pointer"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Confirm Request
                        </button>
                      )}
                      {req.status === 'approved' && req.recipient_confirmed && (
                        <button
                          type="button"
                          onClick={() => handleConfirmDelivery(req.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#22C55E] px-3.5 py-2 text-xs font-bold text-[#0f3d21] hover:bg-emerald-400 cursor-pointer"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Confirm Food Received
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setChatTarget({ listingId: req.listing, title: req.listing_title })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-[#166534] hover:bg-emerald-100 cursor-pointer"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Chat with Donor
                      </button>
                      {['pending', 'approved'].includes(req.status) && (
                        <button
                          type="button"
                          onClick={() => handleCancelRequest(req.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <XCircle className="h-4 w-4" />
                          Cancel Request
                        </button>
                      )}
                      {req.status === 'completed' && !req.has_feedback && (
                        <button
                          type="button"
                          onClick={() => setRatingRequest(req)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-white hover:bg-amber-600 cursor-pointer"
                        >
                          <Star className="h-4 w-4" />
                          Rate & Review
                        </button>
                      )}
                      {req.has_feedback && (
                        <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          Rated {req.feedback_rating}/5
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'chats' && <EnquiryChatBox onUnreadChange={setUnreadChats} />}

          {tab === 'history' && (
            <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
              <h3 className="flex items-center gap-2 text-lg font-bold text-[#1E293B]">
                <History className="h-5 w-5 text-[#166534]" />
                Collection History
              </h3>
              <div className="mt-4 space-y-3">
                {completedRequests.length === 0 ? (
                  <p className="text-sm text-slate-500">No completed food collections yet.</p>
                ) : (
                  completedRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-100 bg-[#F8FAF7] p-4"
                    >
                      <div>
                        <p className="font-bold text-[#1E293B]">{req.listing_title}</p>
                        <p className="text-xs text-slate-600">
                          {req.requested_quantity} {req.listing_unit} from {req.donor_name} •
                          Collected {new Date(req.completed_at).toLocaleString()}
                        </p>
                      </div>
                      {!req.has_feedback ? (
                        <button
                          type="button"
                          onClick={() => setRatingRequest(req)}
                          className="rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                        >
                          Leave Feedback
                        </button>
                      ) : (
                        <span className="text-xs font-bold text-amber-700">
                          Rated {req.feedback_rating}/5
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'complaints' && (
            <div className="space-y-3">
              {complaints.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
                  No reports submitted.
                </div>
              ) : (
                complaints.map((c) => (
                  <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-bold text-[#1E293B]">{c.subject}</h4>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{c.description}</p>
                    {c.responses?.length > 0 && (
                      <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                        {c.responses.map((r) => (
                          <div key={r.id} className="rounded-xl bg-emerald-50/70 p-3 text-xs">
                            <span className="font-bold text-[#166534]">{r.responder_name}: </span>
                            <span>{r.message}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {selectedListing && (
        <FoodDetailModal
          listing={selectedListing}
          onClose={() => setSelectedListing(null)}
          onRequested={loadData}
        />
      )}

      {ratingRequest && (
        <RatingModal
          foodRequest={ratingRequest}
          onClose={() => setRatingRequest(null)}
          onSubmitted={loadData}
        />
      )}

      {showComplaintModal && (
        <ComplaintModal
          onClose={() => setShowComplaintModal(false)}
          onCreated={loadData}
        />
      )}

      {chatTarget && (
        <EnquiryChatModal
          listingId={chatTarget.listingId}
          title={chatTarget.title}
          onClose={() => {
            setChatTarget(null)
            loadData()
          }}
        />
      )}
    </DashboardLayout>
  )
}
