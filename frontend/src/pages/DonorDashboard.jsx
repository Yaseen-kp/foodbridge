import { useCallback, useEffect, useState } from 'react'
import {
  Check,
  CheckCircle2,
  Edit3,
  History,
  ImagePlus,
  Inbox,
  LocateFixed,
  MessageCircle,
  MessageSquareWarning,
  Package,
  PackagePlus,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { ComplaintModal } from '../components/ComplaintModal'
import { EnquiryChatBox } from '../components/EnquiryChatBox'
import { EnquiryChatModal } from '../components/EnquiryChatModal'
import { LocationPickerMap } from '../components/LeafletMap'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { NearbyRecipientsModal } from '../components/NearbyRecipientsModal'
import { DietaryBadge, StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { extractErrorMessage } from '../services/api'
import { chatService } from '../services/chatService'
import { complaintService } from '../services/complaintService'
import { donationService, getBrowserLocationWithAddress } from '../services/donationService'
import { feedbackService } from '../services/feedbackService'
import { requestService } from '../services/requestService'

function toLocalDateTimeInput(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`
}

export function DonorDashboard() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [tab, setTab] = useState('listings')
  const [listings, setListings] = useState([])
  const [incomingRequests, setIncomingRequests] = useState([])
  const [historyData, setHistoryData] = useState({ summary: {}, history: [] })
  const [feedbackList, setFeedbackList] = useState([])
  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)

  const [showListingModal, setShowListingModal] = useState(false)
  const [editingListing, setEditingListing] = useState(null)
  const [showComplaintModal, setShowComplaintModal] = useState(false)

  const defaultForm = () => {
    const now = new Date()
    const exp = new Date(now.getTime() + 6 * 3600 * 1000)
    return {
      title: '',
      description: '',
      dietary_type: 'veg',
      category: 'cooked_meals',
      total_quantity: 20,
      unit: 'meals',
      prepared_at: toLocalDateTimeInput(now),
      expires_at: toLocalDateTimeInput(exp),
      pickup_address: user?.profile?.address || '',
      city: user?.profile?.city || 'Kochi',
      latitude: user?.profile?.latitude ? Number(user.profile.latitude) : 9.9816,
      longitude: user?.profile?.longitude ? Number(user.profile.longitude) : 76.2999,
      pickup_instructions: '',
      image_urls: '',
    }
  }

  const [form, setForm] = useState(defaultForm)
  const [imageFiles, setImageFiles] = useState([])
  const [savingListing, setSavingListing] = useState(false)
  const [locating, setLocating] = useState(false)
  const [actionNotes, setActionNotes] = useState({})
  const [unreadChats, setUnreadChats] = useState(0)
  const [chatTarget, setChatTarget] = useState(null)
  const [nearbyTarget, setNearbyTarget] = useState(null)

  const handleMapLocationChange = async (lat, lng) => {
    setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }))
    try {
      const geo = await donationService.reverseGeocode(lat, lng)
      setForm((prev) => ({
        ...prev,
        latitude: lat,
        longitude: lng,
        pickup_address: geo.address || prev.pickup_address,
        city: geo.city || prev.city,
      }))
    } catch {
      // keep existing address if reverse geocoding unavailable
    }
  }

  const handleUseMyLocation = async () => {
    setLocating(true)
    try {
      const loc = await getBrowserLocationWithAddress()
      setForm((prev) => ({
        ...prev,
        latitude: loc.lat,
        longitude: loc.lng,
        pickup_address: loc.address || prev.pickup_address,
        city: loc.city || prev.city,
      }))
      showToast(
        loc.address
          ? 'Location, pickup address, and city updated!'
          : 'GPS coordinates updated!'
      )
    } catch {
      showToast('Unable to detect GPS location. Click the map to pick a location.', 'info')
    } finally {
      setLocating(false)
    }
  }

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [myListings, incoming, history, fb, comp, chats] = await Promise.all([
        donationService.getMyListings(),
        requestService.getIncomingRequests(),
        donationService.getDonorHistory(),
        feedbackService.getFeedback(),
        complaintService.getComplaints(),
        chatService.getThreads().catch(() => ({ total_unread: 0 })),
      ])
      setListings(Array.isArray(myListings) ? myListings : myListings.results || [])
      setIncomingRequests(Array.isArray(incoming) ? incoming : incoming.results || [])
      setHistoryData(history)
      setFeedbackList(fb.results || [])
      setComplaints(comp.results || [])
      setUnreadChats(chats.total_unread || 0)
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load donor dashboard.'), 'error')
    } finally {
      setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const openCreateModal = () => {
    setEditingListing(null)
    setForm(defaultForm())
    setImageFiles([])
    setShowListingModal(true)
  }

  const openEditModal = (item) => {
    setEditingListing(item)
    setForm({
      title: item.title,
      description: item.description,
      dietary_type: item.dietary_type,
      category: item.category,
      total_quantity: item.total_quantity,
      unit: item.unit,
      prepared_at: toLocalDateTimeInput(new Date(item.prepared_at)),
      expires_at: toLocalDateTimeInput(new Date(item.expires_at)),
      pickup_address: item.pickup_address,
      city: item.city || '',
      latitude: Number(item.latitude),
      longitude: Number(item.longitude),
      pickup_instructions: item.pickup_instructions || '',
      image_urls: '',
    })
    setImageFiles([])
    setShowListingModal(true)
  }

  const handleSaveListing = async (e) => {
    e.preventDefault()
    setSavingListing(true)
    try {
      const fd = new FormData()
      fd.append('title', form.title)
      fd.append('description', form.description)
      fd.append('dietary_type', form.dietary_type)
      fd.append('category', form.category)
      fd.append('total_quantity', String(form.total_quantity))
      fd.append('unit', form.unit)
      fd.append('prepared_at', new Date(form.prepared_at).toISOString())
      fd.append('expires_at', new Date(form.expires_at).toISOString())
      fd.append('pickup_address', form.pickup_address)
      fd.append('city', form.city)
      fd.append('latitude', String(form.latitude))
      fd.append('longitude', String(form.longitude))
      fd.append('pickup_instructions', form.pickup_instructions)
      if (form.image_urls.trim()) {
        fd.append('image_urls', form.image_urls.trim())
      }
      imageFiles.forEach((f) => fd.append('images', f))

      if (editingListing) {
        await donationService.updateListing(editingListing.id, fd)
        showToast('Food listing updated!')
      } else {
        await donationService.createListing(fd)
        showToast('Food listing published!')
      }
      setShowListingModal(false)
      loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSavingListing(false)
    }
  }

  const handleDeleteListing = async (id) => {
    if (!window.confirm('Delete this food listing?')) return
    try {
      await donationService.deleteListing(id)
      showToast('Food listing deleted.')
      loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const handleDeleteImage = async (imgId) => {
    try {
      await donationService.deleteImage(imgId)
      showToast('Image removed.')
      setEditingListing((prev) =>
        prev ? { ...prev, images: prev.images.filter((i) => i.id !== imgId) } : prev
      )
      loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const handleRequestAction = async (reqId, action) => {
    const note = actionNotes[reqId] || ''
    try {
      if (action === 'approve') {
        await requestService.approveRequest(reqId, note)
        showToast('Request approved and available quantity updated!')
      } else if (action === 'reject') {
        await requestService.rejectRequest(reqId, note)
        showToast('Request declined.')
      } else if (action === 'complete') {
        await requestService.completeRequest(reqId)
        showToast('Pickup marked complete and added to history!')
      }
      loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const pendingCount = incomingRequests.filter((r) => r.status === 'pending').length

  const donorNavItems = [
    { id: 'listings', label: 'My Listings', icon: Package, badge: listings.length },
    { id: 'requests', label: 'Pickup Requests', icon: Inbox, badge: pendingCount || null },
    { id: 'chats', label: 'Enquiry Chats', icon: MessageCircle, badge: unreadChats || null },
    {
      id: 'history',
      label: 'History & Ratings',
      icon: History,
      badge: historyData.history?.length || 0,
    },
    { id: 'complaints', label: 'My Reports', icon: MessageSquareWarning, badge: complaints.length },
  ]

  return (
    <DashboardLayout
      title="Donor Dashboard"
      subtitle="Publish surplus food, manage pickup requests, and track your redistribution impact."
      navItems={donorNavItems}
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
            onClick={openCreateModal}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#14532d] cursor-pointer"
          >
            <PackagePlus className="h-4 w-4" />
            Donate Surplus Food
          </button>
        </>
      }
    >
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Active Listings</p>
          <p className="mt-2 text-3xl font-extrabold text-[#166534]">
            {historyData.summary?.active_listings ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Pending Requests</p>
          <p className="mt-2 text-3xl font-extrabold text-amber-600">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Completed Pickups</p>
          <p className="mt-2 text-3xl font-extrabold text-[#1E293B]">
            {historyData.summary?.completed_pickups ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Units Donated</p>
          <p className="mt-2 text-3xl font-extrabold text-[#22C55E]">
            {historyData.summary?.total_quantity_donated ?? 0}
          </p>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading your donor workspace..." />
      ) : (
        <>
          {tab === 'listings' && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {listings.length === 0 ? (
                <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                  <p className="font-semibold text-slate-700">No food listings published yet.</p>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="mt-3 rounded-xl bg-[#166534] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                  >
                    Create Your First Listing
                  </button>
                </div>
              ) : (
                listings.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <DietaryBadge type={item.dietary_type} />
                        <StatusBadge status={item.status} />
                      </div>
                      {item.images?.[0]?.url && (
                        <img
                          src={item.images[0].url}
                          alt={item.title}
                          className="mt-3 h-36 w-full rounded-xl object-cover"
                        />
                      )}
                      <h3 className="mt-3 text-lg font-bold text-[#1E293B]">{item.title}</h3>
                      <p className="mt-1 text-xs text-slate-500 line-clamp-2">{item.description}</p>
                      <div className="mt-3 space-y-1 text-xs text-slate-600">
                        <p>
                          Remaining:{' '}
                          <strong className="text-[#166534]">
                            {item.available_quantity} / {item.total_quantity} {item.unit}
                          </strong>
                        </p>
                        <p>Expires: {new Date(item.expires_at).toLocaleString()}</p>
                        <p>Pending requests: {item.pending_requests_count}</p>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-slate-100 pt-3">
                      {!item.is_expired &&
                        item.available_quantity > 0 &&
                        ['available', 'partially_claimed'].includes(item.status) && (
                          <button
                            type="button"
                            onClick={() => setNearbyTarget(item)}
                            className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-[#166534] hover:bg-emerald-100 cursor-pointer"
                          >
                            <Users className="h-3.5 w-3.5" />
                            Nearby Eligible Recipients
                          </button>
                        )}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteListing(item.id)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'requests' && (
            <div className="space-y-4">
              {incomingRequests.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
                  No incoming requests yet.
                </div>
              ) : (
                incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={req.status} />
                        {req.fulfillment_type === 'delivery' && (
                          <StatusBadge status={req.delivery_status} />
                        )}
                        <span className="text-xs font-semibold text-slate-500">
                          {new Date(req.created_at).toLocaleString()}
                        </span>
                        {req.pickup_code && (
                          <span className="rounded-lg bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-[#166534]">
                            Pickup Code: {req.pickup_code}
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-[#1E293B]">
                        {req.recipient_name}{' '}
                        <span className="text-xs font-normal text-slate-500 capitalize">
                          ({req.recipient_entity_type.replace(/_/g, ' ')})
                          {req.recipient_verified ? ' • Verified' : ' • Unverified'}
                        </span>
                      </h3>
                      <p className="text-sm text-slate-700">
                        Requested{' '}
                        <strong className="text-[#166534]">
                          {req.requested_quantity} {req.listing_unit}
                        </strong>{' '}
                        of <strong>{req.listing_title}</strong> (Remaining:{' '}
                        {req.listing_available_quantity})
                      </p>
                      {req.fulfillment_type === 'delivery' && (
                        <p className="text-xs text-slate-700">
                          <strong>Volunteer Delivery:</strong>{' '}
                          {req.volunteer_name
                            ? `${req.volunteer_name}${req.volunteer_phone ? ` (${req.volunteer_phone})` : ''}`
                            : 'Waiting for a volunteer to accept'}{' '}
                          → Drop-off: {req.delivery_address}
                        </p>
                      )}
                      {req.message && (
                        <p className="text-xs text-slate-600 italic">
                          Recipient note: &ldquo;{req.message}&rdquo;
                        </p>
                      )}
                      {req.recipient_phone && (
                        <p className="text-xs text-slate-500">Phone: {req.recipient_phone}</p>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      {req.status === 'pending' && (
                        <>
                          <input
                            type="text"
                            placeholder="Optional pickup note..."
                            value={actionNotes[req.id] || ''}
                            onChange={(e) =>
                              setActionNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#166534] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleRequestAction(req.id, 'approve')}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14532d] cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestAction(req.id, 'reject')}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </>
                      )}
                      {req.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleRequestAction(req.id, 'complete')}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#22C55E] px-4 py-2 text-xs font-bold text-[#0f3d21] hover:bg-emerald-400 cursor-pointer"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Mark Pickup Completed
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setChatTarget({
                            listingId: req.listing,
                            recipientId: req.recipient,
                            title: req.listing_title,
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-[#166534] hover:bg-emerald-100 cursor-pointer"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Chat
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'chats' && <EnquiryChatBox onUnreadChange={setUnreadChats} />}

          {tab === 'history' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
                <h3 className="flex items-center gap-2 text-lg font-bold text-[#1E293B]">
                  <History className="h-5 w-5 text-[#166534]" />
                  Completed Donation History
                </h3>
                <div className="mt-4 space-y-3">
                  {(historyData.history || []).length === 0 ? (
                    <p className="text-sm text-slate-500">No completed donations yet.</p>
                  ) : (
                    historyData.history.map((h) => (
                      <div
                        key={h.id}
                        className="rounded-xl border border-slate-100 bg-[#F8FAF7] p-4 text-sm"
                      >
                        <div className="flex items-center justify-between">
                          <strong className="text-[#1E293B]">{h.food_title}</strong>
                          <span className="font-bold text-[#166534]">
                            {h.quantity} {h.unit}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          Collected by {h.recipient_name} •{' '}
                          {new Date(h.completed_at).toLocaleString()}
                        </p>
                        {h.rating && (
                          <p className="mt-1.5 text-xs text-amber-700 font-semibold">
                            Rated {h.rating}/5 {h.feedback_comment ? `— "${h.feedback_comment}"` : ''}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
                <h3 className="flex items-center gap-2 text-lg font-bold text-[#1E293B]">
                  <Star className="h-5 w-5 text-amber-500" />
                  Recipient Ratings & Feedback
                </h3>
                <div className="mt-4 space-y-3">
                  {feedbackList.length === 0 ? (
                    <p className="text-sm text-slate-500">No ratings received yet.</p>
                  ) : (
                    feedbackList.map((fb) => (
                      <div key={fb.id} className="rounded-xl border border-slate-100 p-4 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#1E293B]">{fb.recipient_name}</span>
                          <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                            {fb.rating}/5
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {fb.listing_title} ({fb.quantity} {fb.unit})
                        </p>
                        {fb.comment && <p className="mt-2 text-xs text-slate-700">{fb.comment}</p>}
                      </div>
                    ))
                  )}
                </div>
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

      {/* Create / Edit Food Listing Modal */}
      {showListingModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4">
          <div className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-8 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setShowListingModal(false)}
              className="absolute right-3 top-3 sm:right-4 sm:top-4 inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
              aria-label="Close listing modal"
            >
              <X className="h-5 w-5" />
            </button>

            <h2 className="pr-10 text-xl sm:text-2xl font-extrabold text-[#1E293B]">
              {editingListing ? 'Edit Surplus Food Listing' : 'Publish Surplus Food'}
            </h2>

            <form onSubmit={handleSaveListing} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Food Name / Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Fresh Veg Pulao & Dal Meal Boxes"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#166534] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Ingredients, packaging, allergen notes..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-[#166534] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Diet *</label>
                  <select
                    value={form.dietary_type}
                    onChange={(e) => setForm({ ...form, dietary_type: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="veg">Vegetarian</option>
                    <option value="non_veg">Non-Veg</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="cooked_meals">Cooked Meals</option>
                    <option value="bakery">Bakery & Bread</option>
                    <option value="produce">Fruits & Vegetables</option>
                    <option value="packaged">Packaged Food</option>
                    <option value="beverages">Beverages</option>
                    <option value="dairy">Dairy & Desserts</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.total_quantity}
                    onChange={(e) => setForm({ ...form, total_quantity: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Unit *</label>
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="meals">Meals</option>
                    <option value="kg">Kilograms (kg)</option>
                    <option value="packs">Packs</option>
                    <option value="boxes">Boxes</option>
                    <option value="liters">Liters</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Preparation Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={form.prepared_at}
                    onChange={(e) => setForm({ ...form, prepared_at: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Expiry Time *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={form.expires_at}
                    onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Pickup Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.pickup_address}
                    onChange={(e) => setForm({ ...form, pickup_address: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-600">
                    Pickup GPS Pin (click map or drag pin)
                  </label>
                  <button
                    type="button"
                    disabled={locating}
                    onClick={handleUseMyLocation}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534] hover:underline disabled:opacity-60 cursor-pointer"
                  >
                    <LocateFixed className="h-3.5 w-3.5" />
                    {locating ? 'Locating...' : 'Use My Location'}
                  </button>
                </div>
                <LocationPickerMap
                  latitude={form.latitude}
                  longitude={form.longitude}
                  onChange={handleMapLocationChange}
                  height="190px"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Pickup Instructions
                </label>
                <input
                  type="text"
                  value={form.pickup_instructions}
                  onChange={(e) => setForm({ ...form, pickup_instructions: e.target.value })}
                  placeholder="e.g. Ring bell at kitchen service entrance"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              {editingListing?.images?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-slate-600 mb-1.5">Current Photos</p>
                  <div className="flex flex-wrap gap-2">
                    {editingListing.images.map((img) => (
                      <div key={img.id} className="relative h-16 w-20 overflow-hidden rounded-lg">
                        <img src={img.url} alt="" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => handleDeleteImage(img.id)}
                          className="absolute right-1 top-1 rounded-full bg-red-600 p-0.5 text-white cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Upload Food Photos (Multiple)
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 px-3 py-2.5 text-xs font-semibold text-[#166534]">
                    <ImagePlus className="h-4 w-4" />
                    <span>
                      {imageFiles.length > 0
                        ? `${imageFiles.length} file(s) selected`
                        : 'Select images...'}
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setImageFiles(Array.from(e.target.files || []))}
                    />
                  </label>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Or Image URLs (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={form.image_urls}
                    onChange={(e) => setForm({ ...form, image_urls: e.target.value })}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingListing}
                className="w-full rounded-xl bg-[#166534] py-3 text-sm font-bold text-white hover:bg-[#14532d] disabled:opacity-60 cursor-pointer"
              >
                {savingListing
                  ? 'Saving Listing...'
                  : editingListing
                    ? 'Save Changes'
                    : 'Publish Food Listing'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showComplaintModal && (
        <ComplaintModal
          onClose={() => setShowComplaintModal(false)}
          onCreated={loadAll}
        />
      )}

      {chatTarget && (
        <EnquiryChatModal
          listingId={chatTarget.listingId}
          recipientId={chatTarget.recipientId}
          title={chatTarget.title}
          onClose={() => {
            setChatTarget(null)
            loadAll()
          }}
        />
      )}

      {nearbyTarget && (
        <NearbyRecipientsModal
          listing={nearbyTarget}
          onClose={() => setNearbyTarget(null)}
          onInformed={loadAll}
        />
      )}
    </DashboardLayout>
  )
}
