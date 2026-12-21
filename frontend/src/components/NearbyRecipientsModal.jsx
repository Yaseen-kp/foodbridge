import { useCallback, useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import {
  BellRing,
  CheckCircle2,
  MapPin,
  Phone,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { extractErrorMessage } from '../services/api'
import { donationService } from '../services/donationService'
import { LoadingSpinner } from './LoadingSpinner'

function makePin(color, text) {
  return L.divIcon({
    className: 'fb-custom-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;min-width:32px;height:32px;padding:0 6px;border-radius:9999px;background:${color};color:#fff;border:3px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.28);font-weight:700;font-size:11px;">${text}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -16],
  })
}

export function NearbyRecipientsModal({ listing, onClose, onInformed }) {
  const { showToast } = useToast()

  const [recipients, setRecipients] = useState([])
  const [listingInfo, setListingInfo] = useState(listing)
  const [loading, setLoading] = useState(true)
  const [radiusKm, setRadiusKm] = useState('')
  const [entityType, setEntityType] = useState('')
  const [customMessage, setCustomMessage] = useState('')
  const [sendingId, setSendingId] = useState(null)
  const [sendingAll, setSendingAll] = useState(false)

  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const layerRef = useRef(null)

  const loadRecipients = useCallback(async () => {
    setLoading(true)
    try {
      const params = {}
      if (radiusKm) params.radius_km = radiusKm
      if (entityType) params.entity_type = entityType
      const data = await donationService.getNearbyRecipients(listing.id, params)
      setRecipients(data.results || [])
      if (data.listing) setListingInfo(data.listing)
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load nearby recipients.'), 'error')
    } finally {
      setLoading(false)
    }
  }, [listing.id, radiusKm, entityType, showToast])

  useEffect(() => {
    loadRecipients()
  }, [loadRecipients])

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return
    const center = [
      Number(listingInfo?.latitude || 9.9816),
      Number(listingInfo?.longitude || 76.2999),
    ]
    const map = L.map(mapContainerRef.current, { center, zoom: 12 })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)
    layerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(mapContainerRef.current)

    return () => {
      observer.disconnect()
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [listingInfo?.latitude, listingInfo?.longitude])

  useEffect(() => {
    const map = mapRef.current
    const group = layerRef.current
    if (!map || !group) return

    group.clearLayers()
    const bounds = []

    if (listingInfo?.latitude != null && listingInfo?.longitude != null) {
      const pos = [Number(listingInfo.latitude), Number(listingInfo.longitude)]
      bounds.push(pos)
      L.marker(pos, { icon: makePin('#F59E0B', 'FOOD') })
        .bindPopup(
          `<strong>${listingInfo.title}</strong><br/>${listingInfo.available_quantity} ${listingInfo.unit} available`
        )
        .addTo(group)
    }

    recipients.forEach((rec) => {
      if (rec.latitude == null || rec.longitude == null) return
      const pos = [Number(rec.latitude), Number(rec.longitude)]
      bounds.push(pos)
      L.marker(pos, { icon: makePin('#166534', `${rec.people_count}p`) })
        .bindPopup(
          `<strong>${rec.organization_name}</strong><br/>${rec.people_count} people (${rec.entity_type})${
            rec.distance_km != null ? `<br/>${rec.distance_km} km away` : ''
          }`
        )
        .addTo(group)
    })

    if (bounds.length === 1) map.setView(bounds[0], 13)
    else if (bounds.length > 1) map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 })
  }, [recipients, listingInfo])

  const handleInformOne = async (rec) => {
    setSendingId(rec.id)
    try {
      await donationService.informRecipient(listing.id, {
        recipient_id: rec.id,
        message: customMessage.trim(),
      })
      showToast(`Informed ${rec.organization_name} (${rec.people_count} people)!`)
      setRecipients((prev) =>
        prev.map((item) => (item.id === rec.id ? { ...item, already_informed: true } : item))
      )
      onInformed?.()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSendingId(null)
    }
  }

  const unnotifiedIds = recipients.filter((r) => !r.already_informed).map((r) => r.id)

  const handleInformAll = async () => {
    if (unnotifiedIds.length === 0) return
    setSendingAll(true)
    try {
      const res = await donationService.informRecipient(listing.id, {
        recipient_ids: unnotifiedIds,
        message: customMessage.trim(),
      })
      showToast(res.message || 'Informed all eligible nearby recipients!')
      setRecipients((prev) => prev.map((item) => ({ ...item, already_informed: true })))
      onInformed?.()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSendingAll(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 p-0 sm:p-4 backdrop-blur-xs">
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-emerald-100 bg-[#166534] px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-extrabold truncate">
              Nearby Eligible Recipients
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-emerald-100">
              Showing orphanages, hostels &amp; NGOs with{' '}
              <strong>
                people &le; {listingInfo?.available_quantity} {listingInfo?.unit}
              </strong>{' '}
              available for &ldquo;{listingInfo?.title}&rdquo;
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#F8FAF7]">
          {/* Filters & Optional Message */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-2xl border border-emerald-100 bg-white p-3.5 shadow-xs">
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm"
            >
              <option value="">Any Distance</option>
              <option value="10">Within 10 km</option>
              <option value="25">Within 25 km</option>
              <option value="50">Within 50 km</option>
            </select>
            <select
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm"
            >
              <option value="">All Institution Types</option>
              <option value="orphanage">Orphanages</option>
              <option value="hostel">Hostels</option>
              <option value="ngo">NGOs / Shelters</option>
            </select>
            <input
              type="text"
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              placeholder="Optional note (e.g. Pickup before 8 PM)..."
              className="lg:col-span-2 min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm focus:border-[#166534] focus:outline-none"
            />
          </div>

          {/* Map */}
          <div
            ref={mapContainerRef}
            style={{ height: 'clamp(200px, 28vh, 260px)' }}
            className="w-full rounded-2xl border border-emerald-100 shadow-xs overflow-hidden"
          />

          {/* Action Bar */}
          {!loading && recipients.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm font-semibold text-slate-700">
                Found <span className="text-[#166534]">{recipients.length}</span> eligible nearby
                recipient(s)
              </p>
              {unnotifiedIds.length > 0 && (
                <button
                  type="button"
                  disabled={sendingAll}
                  onClick={handleInformAll}
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-60 cursor-pointer"
                >
                  <BellRing className="h-4 w-4" />
                  {sendingAll
                    ? 'Informing...'
                    : `Inform All Eligible (${unnotifiedIds.length})`}
                </button>
              )}
            </div>
          )}

          {/* Recipients List */}
          {loading ? (
            <LoadingSpinner label="Finding nearby eligible recipients..." />
          ) : recipients.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Users className="mx-auto h-9 w-9 text-slate-400" />
              <p className="mt-2 font-bold text-[#1E293B]">No matching recipients found</p>
              <p className="mt-1 text-xs text-slate-500">
                No registered orphanages, hostels, or NGOs within this radius currently have{' '}
                {listingInfo?.available_quantity} or fewer residents.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {recipients.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-bold text-[#1E293B] text-sm sm:text-base">
                            {rec.organization_name}
                          </h3>
                          {rec.is_verified && (
                            <ShieldCheck className="h-4 w-4 text-[#22C55E] shrink-0" />
                          )}
                        </div>
                        <p className="text-xs capitalize text-slate-500">
                          {rec.entity_type.replace(/_/g, ' ')} • Contact: {rec.full_name}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-[#166534]">
                        <Users className="h-3.5 w-3.5" />
                        {rec.people_count} people
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 space-y-1 pt-1">
                      <p className="flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#166534] shrink-0 mt-0.5" />
                        <span>
                          {rec.address || rec.city || 'Address not specified'}
                          {rec.distance_km != null && (
                            <strong className="ml-1.5 text-[#166534]">
                              ({rec.distance_km} km away)
                            </strong>
                          )}
                        </span>
                      </p>
                      {rec.phone && (
                        <p className="flex items-center gap-1.5 text-slate-500">
                          <Phone className="h-3.5 w-3.5 shrink-0" />
                          {rec.phone}
                        </p>
                      )}
                    </div>
                  </div>

                  {rec.already_informed ? (
                    <div className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-[#166534]">
                      <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
                      Informed via Notification &amp; Chat
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={sendingId === rec.id}
                      onClick={() => handleInformOne(rec)}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#166534] px-3 py-2 text-xs font-semibold text-white hover:bg-[#14532d] disabled:opacity-60 cursor-pointer"
                    >
                      <BellRing className="h-4 w-4" />
                      {sendingId === rec.id ? 'Sending Invite...' : 'Inform About Food'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
