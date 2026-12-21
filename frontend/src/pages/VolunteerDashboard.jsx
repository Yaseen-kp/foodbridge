import { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  ExternalLink,
  History,
  MapPin,
  MessageSquareWarning,
  Navigation,
  PackageCheck,
  Phone,
  Truck,
} from 'lucide-react'
import { ComplaintModal } from '../components/ComplaintModal'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { StatusBadge } from '../components/StatusBadge'
import { useToast } from '../context/ToastContext'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { extractErrorMessage } from '../services/api'
import { complaintService } from '../services/complaintService'
import { requestService } from '../services/requestService'

export function VolunteerDashboard() {
  const { showToast } = useToast()

  const [tab, setTab] = useState('available')
  const [availableOrders, setAvailableOrders] = useState([])
  const [myDeliveries, setMyDeliveries] = useState([])
  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [notes, setNotes] = useState({})
  const [showComplaintModal, setShowComplaintModal] = useState(false)

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [availRes, mineRes, compRes] = await Promise.all([
        requestService.getVolunteerAvailable(),
        requestService.getVolunteerMyDeliveries(),
        complaintService.getComplaints(),
      ])
      setAvailableOrders(availRes.results || [])
      setMyDeliveries(mineRes.results || [])
      setComplaints(compRes.results || [])
    } catch (err) {
      if (!silent) showToast(extractErrorMessage(err, 'Failed to load volunteer panel.'), 'error')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [showToast])

  useEffect(() => {
    loadData()
    const timer = setInterval(() => loadData(true), 15000)
    return () => clearInterval(timer)
  }, [loadData])

  const handleAccept = async (orderId) => {
    setBusyId(orderId)
    try {
      await requestService.acceptDelivery(orderId, notes[orderId] || '')
      showToast('Delivery accepted! Donor and recipient have been notified.')
      setTab('active')
      loadData(true)
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const handleReceiveFood = async (orderId) => {
    setBusyId(orderId)
    try {
      await requestService.receiveDeliveryFood(orderId)
      showToast('Marked as received from donor! Proceed to deliver to the recipient.')
      loadData(true)
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const handleDeliverFood = async (orderId) => {
    setBusyId(orderId)
    try {
      await requestService.deliverDeliveryFood(orderId)
      showToast('Food marked placed/delivered! Donation completed.')
      loadData(true)
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const activeDeliveries = myDeliveries.filter((d) =>
    ['accepted', 'picked_up'].includes(d.delivery_status) &&
    !['rejected', 'cancelled', 'completed'].includes(d.status)
  )
  const completedDeliveries = myDeliveries.filter((d) => d.delivery_status === 'delivered')
  const totalPortionsDelivered = completedDeliveries.reduce(
    (sum, d) => sum + (d.requested_quantity || 0),
    0
  )

  const navItems = [
    {
      id: 'available',
      label: 'Available Deliveries',
      icon: Truck,
      badge: availableOrders.length || null,
    },
    {
      id: 'active',
      label: 'Active Deliveries',
      icon: PackageCheck,
      badge: activeDeliveries.length || null,
    },
    {
      id: 'history',
      label: 'Completed History',
      icon: History,
      badge: completedDeliveries.length,
    },
    { id: 'complaints', label: 'My Reports', icon: MessageSquareWarning, badge: complaints.length },
  ]

  return (
    <DashboardLayout
      title="Volunteer Delivery Panel"
      subtitle="Receive alerts for delivery orders, accept pickups from donors, and place food safely with recipients."
      navItems={navItems}
      activeNav={tab}
      onNavChange={setTab}
      actions={
        <button
          type="button"
          onClick={() => setShowComplaintModal(true)}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <MessageSquareWarning className="h-4 w-4 text-amber-600" />
          Report Issue
        </button>
      }
    >
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Open Delivery Orders</p>
          <p className="mt-2 text-3xl font-extrabold text-amber-600">{availableOrders.length}</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">My Active Deliveries</p>
          <p className="mt-2 text-3xl font-extrabold text-[#166534]">{activeDeliveries.length}</p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Completed Drops</p>
          <p className="mt-2 text-3xl font-extrabold text-[#1E293B]">
            {completedDeliveries.length}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase text-slate-500">Units Delivered</p>
          <p className="mt-2 text-3xl font-extrabold text-[#22C55E]">{totalPortionsDelivered}</p>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading volunteer deliveries..." />
      ) : (
        <>
          {tab === 'available' && (
            <div className="space-y-4">
              {availableOrders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                  <Truck className="mx-auto h-10 w-10 text-slate-400" />
                  <p className="mt-3 font-bold text-[#1E293B]">No open delivery orders right now</p>
                  <p className="mt-1 text-xs text-slate-500">
                    When a recipient places an order with the Volunteer Delivery option, you will be
                    notified and it will appear here automatically.
                  </p>
                </div>
              ) : (
                availableOrders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                  >
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={order.delivery_status} />
                        <StatusBadge status={order.status} />
                        {order.distance_to_pickup_km != null && (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#166534]">
                            {order.distance_to_pickup_km} km from you
                          </span>
                        )}
                      </div>

                      <h3 className="text-lg font-bold text-[#1E293B]">
                        {order.listing_title}{' '}
                        <span className="text-sm font-bold text-[#166534]">
                          ({order.requested_quantity} {order.listing_unit})
                        </span>
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                        <div className="rounded-xl bg-[#F8FAF7] p-3 border border-emerald-100">
                          <p className="font-bold uppercase text-[#166534]">
                            1. Pick Up From (Donor)
                          </p>
                          <p className="mt-1 font-semibold text-[#1E293B]">{order.donor_name}</p>
                          <p className="mt-0.5 text-slate-600">{order.pickup_address}</p>
                        </div>
                        <div className="rounded-xl bg-amber-50/70 p-3 border border-amber-100">
                          <p className="font-bold uppercase text-amber-900">
                            2. Deliver To (Recipient)
                          </p>
                          <p className="mt-1 font-semibold text-[#1E293B]">{order.recipient_name}</p>
                          <p className="mt-0.5 text-slate-600">{order.delivery_address}</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 lg:w-64 shrink-0">
                      <input
                        type="text"
                        value={notes[order.id] || ''}
                        onChange={(e) =>
                          setNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        placeholder="Optional ETA note..."
                        className="w-full min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#166534] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handleAccept(order.id)}
                        className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#14532d] disabled:opacity-60 cursor-pointer"
                      >
                        <Truck className="h-4 w-4" />
                        {busyId === order.id ? 'Accepting...' : 'Accept Delivery'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'active' && (
            <div className="space-y-4">
              {activeDeliveries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
                  No active deliveries assigned to you right now.
                </div>
              ) : (
                activeDeliveries.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={order.delivery_status} />
                        <StatusBadge status={order.status} />
                        {order.pickup_code && (
                          <span className="rounded-lg bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-[#166534]">
                            Pickup Code: {order.pickup_code}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-500">
                        Order #{order.id} • {order.requested_quantity} {order.listing_unit}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-[#1E293B]">{order.listing_title}</h3>

                    {/* Step Progress */}
                    <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
                      <div className="rounded-xl bg-emerald-100 text-[#166534] py-2 px-2">
                        1. Accepted
                      </div>
                      <div
                        className={`rounded-xl py-2 px-2 ${
                          order.delivery_status === 'picked_up'
                            ? 'bg-emerald-100 text-[#166534]'
                            : order.status === 'approved'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        2. {order.delivery_status === 'picked_up' ? 'Food Received' : 'Receive Food'}
                      </div>
                      <div className="rounded-xl bg-slate-100 text-slate-500 py-2 px-2">
                        3. Place / Deliver
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="rounded-xl bg-[#F8FAF7] p-4 border border-emerald-100 space-y-1.5">
                        <p className="font-bold uppercase text-[#166534]">Pickup From Donor</p>
                        <p className="font-semibold text-sm text-[#1E293B]">{order.donor_name}</p>
                        <p className="flex items-start gap-1.5 text-slate-600">
                          <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#166534]" />
                          {order.pickup_address}
                        </p>
                        {order.donor_phone && (
                          <p className="flex items-center gap-1.5 text-slate-600">
                            <Phone className="h-3.5 w-3.5" />
                            {order.donor_phone}
                          </p>
                        )}
                        {order.pickup_instructions && (
                          <p className="text-slate-500">Note: {order.pickup_instructions}</p>
                        )}
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${order.latitude}&mlon=${order.longitude}#map=16/${order.latitude}/${order.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-[#166534] hover:underline pt-1"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          Pickup Map
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>

                      <div className="rounded-xl bg-amber-50/60 p-4 border border-amber-100 space-y-1.5">
                        <p className="font-bold uppercase text-amber-900">Deliver To Recipient</p>
                        <p className="font-semibold text-sm text-[#1E293B]">
                          {order.recipient_name}
                        </p>
                        <p className="flex items-start gap-1.5 text-slate-600">
                          <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700" />
                          {order.delivery_address}
                        </p>
                        {order.recipient_phone && (
                          <p className="flex items-center gap-1.5 text-slate-600">
                            <Phone className="h-3.5 w-3.5" />
                            {order.recipient_phone}
                          </p>
                        )}
                        {order.delivery_latitude && order.delivery_longitude && (
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${order.delivery_latitude}&mlon=${order.delivery_longitude}#map=16/${order.delivery_latitude}/${order.delivery_longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-amber-800 hover:underline pt-1"
                          >
                            <Navigation className="h-3.5 w-3.5" />
                            Drop-off Map
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-slate-100">
                      {order.delivery_status === 'accepted' && order.status === 'pending' && (
                        <div className="w-full rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-semibold text-amber-800 text-center">
                          Waiting for Donor approval before you can pick up the food.
                        </div>
                      )}

                      {order.delivery_status === 'accepted' && order.status === 'approved' && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleReceiveFood(order.id)}
                          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#14532d] disabled:opacity-60 cursor-pointer"
                        >
                          <PackageCheck className="h-4 w-4" />
                          {busyId === order.id
                            ? 'Updating...'
                            : 'Mark Food Received from Donor'}
                        </button>
                      )}

                      {order.delivery_status === 'picked_up' && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleDeliverFood(order.id)}
                          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#22C55E] px-5 py-2.5 text-sm font-bold text-[#0f3d21] hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {busyId === order.id
                            ? 'Completing...'
                            : 'Mark Food Placed / Delivered'}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
              <h3 className="flex items-center gap-2 text-lg font-bold text-[#1E293B]">
                <History className="h-5 w-5 text-[#166534]" />
                Completed Volunteer Deliveries
              </h3>
              <div className="mt-4 space-y-3">
                {completedDeliveries.length === 0 ? (
                  <p className="text-sm text-slate-500">No completed deliveries yet.</p>
                ) : (
                  completedDeliveries.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-xl border border-slate-100 bg-[#F8FAF7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold text-[#1E293B]">{d.listing_title}</p>
                        <p className="text-xs text-slate-600">
                          {d.donor_name} → {d.recipient_name} ({d.delivery_address})
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p className="text-xs font-bold text-[#166534]">
                          {d.requested_quantity} {d.listing_unit}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {d.delivered_at ? new Date(d.delivered_at).toLocaleString() : ''}
                        </p>
                      </div>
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

      {showComplaintModal && (
        <ComplaintModal
          onClose={() => setShowComplaintModal(false)}
          onCreated={() => loadData(true)}
        />
      )}
    </DashboardLayout>
  )
}
