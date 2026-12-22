import { useCallback, useEffect, useState } from 'react'
import {
  BarChart3,
  Check,
  ClipboardList,
  ExternalLink,
  Mail,
  MessageSquareWarning,
  Package,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { AdminAIRecommendations } from '../components/AdminAIRecommendations'
import { AnalyticsCharts } from '../components/AnalyticsCharts'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { StatusBadge } from '../components/StatusBadge'
import { useToast } from '../context/ToastContext'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { extractErrorMessage } from '../services/api'
import { authService } from '../services/authService'
import { complaintService } from '../services/complaintService'
import { dashboardService } from '../services/dashboardService'
import { donationService } from '../services/donationService'
import { requestService } from '../services/requestService'

export function AdminDashboard() {
  const { showToast } = useToast()

  const [tab, setTab] = useState('overview')
  const [overview, setOverview] = useState(null)
  const [verifications, setVerifications] = useState([])
  const [users, setUsers] = useState([])
  const [listings, setListings] = useState([])
  const [requests, setRequests] = useState([])
  const [complaints, setComplaints] = useState([])
  const [contacts, setContacts] = useState([])
  const [loading, setLoading] = useState(true)

  const [reviewNotes, setReviewNotes] = useState({})
  const [complaintReplies, setComplaintReplies] = useState({})
  const [userRoleFilter, setUserRoleFilter] = useState('')

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const [ov, ver, usr, lst, req, comp, cnt] = await Promise.all([
        dashboardService.getAdminOverview(),
        authService.adminGetVerifications(),
        authService.adminGetUsers(userRoleFilter ? { role: userRoleFilter } : {}),
        dashboardService.getAdminListings(),
        dashboardService.getAdminRequests(),
        complaintService.getComplaints(),
        dashboardService.getAdminContacts(),
      ])
      setOverview(ov)
      setVerifications(ver.results || ver || [])
      setUsers(usr.results || usr || [])
      setListings(lst.results || [])
      setRequests(req.results || [])
      setComplaints(comp.results || [])
      setContacts(cnt.results || [])
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load admin analytics.'), 'error')
    } finally {
      setLoading(false)
    }
  }, [userRoleFilter, showToast])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const handleReviewVerification = async (id, decision) => {
    try {
      await authService.adminReviewVerification(id, {
        status: decision,
        admin_notes: reviewNotes[id] || '',
      })
      showToast(`Verification ${decision}.`)
      loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const handleToggleUser = async (userId, field, value) => {
    try {
      await authService.adminUpdateUser(userId, { [field]: value })
      showToast('User updated.')
      loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const handleDeleteListing = async (id) => {
    if (!window.confirm('Remove this listing?')) return
    try {
      await donationService.deleteListing(id)
      showToast('Listing deleted.')
      loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const handleCompleteRequest = async (id) => {
    try {
      await requestService.completeRequest(id)
      showToast('Request marked completed.')
      loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const handleRespondComplaint = async (id, statusValue) => {
    const message = (complaintReplies[id] || '').trim()
    try {
      if (message) {
        await complaintService.respondToComplaint(id, { message, status: statusValue })
      } else {
        await complaintService.updateComplaintStatus(id, statusValue)
      }
      showToast('Complaint updated.')
      setComplaintReplies((prev) => ({ ...prev, [id]: '' }))
      loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const handleResolveContact = async (id) => {
    try {
      await dashboardService.resolveAdminContact(id, true)
      showToast('Inquiry marked resolved.')
      loadAll()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    }
  }

  const adminNavItems = [
    { id: 'overview', label: 'Analytics Overview', icon: BarChart3 },
    {
      id: 'ai_matches',
      label: 'AI Recommendations',
      icon: Sparkles,
      badge: listings.filter((l) => ['available', 'partially_claimed'].includes(l.status)).length || null,
    },
    {
      id: 'verifications',
      label: 'Verifications',
      icon: ShieldCheck,
      badge: overview?.users?.pending_verifications || null,
    },
    { id: 'users', label: 'Users', icon: Users, badge: users.length },
    { id: 'listings', label: 'Listings', icon: Package, badge: listings.length },
    { id: 'requests', label: 'Requests', icon: ClipboardList, badge: requests.length },
    {
      id: 'complaints',
      label: 'Complaints',
      icon: MessageSquareWarning,
      badge: overview?.moderation?.open_complaints || null,
    },
    { id: 'contacts', label: 'Messages', icon: Mail, badge: contacts.length },
  ]

  return (
    <DashboardLayout
      title="Admin Moderation & Analytics"
      subtitle="Verify orphanages and hostels, oversee surplus listings, moderate complaints, and monitor impact."
      navItems={adminNavItems}
      activeNav={tab}
      onNavChange={setTab}
    >
      {loading && !overview ? (
        <LoadingSpinner label="Loading platform analytics..." />
      ) : (
        <>
          {tab === 'overview' && overview && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-slate-500">Total Users</p>
                  <p className="mt-2 text-3xl font-extrabold text-[#1E293B]">
                    {overview.users.total}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {overview.users.donors} Donors • {overview.users.recipients} Recipients •{' '}
                    {overview.users.volunteers ?? 0} Volunteers
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Meals Redistributed
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-[#166534]">
                    {overview.waste_reduction?.total_meals_redistributed ??
                      overview.requests.total_quantity_donated}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    of {overview.waste_reduction?.total_meals_donated ?? overview.listings.total_quantity_listed}{' '}
                    donated • {overview.waste_reduction?.total_donations_completed ?? 0} completed •{' '}
                    {overview.waste_reduction?.total_recipients_served ?? 0} orgs served
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Food Waste Reduced
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-[#22C55E]">
                    {overview.waste_reduction?.estimated_kg_saved ?? 0} kg
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {overview.waste_reduction?.co2_prevented_kg ?? 0} kg CO2e prevented (
                    {overview.waste_reduction?.waste_reduction_rate_pct ?? 0}%)
                  </p>
                </div>
                <div className="rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Pending Verifications
                  </p>
                  <p className="mt-2 text-3xl font-extrabold text-amber-600">
                    {overview.users.pending_verifications}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {overview.users.verified_recipients} verified recipients •{' '}
                    {overview.moderation.open_complaints} open complaints
                  </p>
                </div>
              </div>

              <AnalyticsCharts overview={overview} />

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
                  <h3 className="font-bold text-[#1E293B]">Listings by Status</h3>
                  <div className="mt-4 space-y-3">
                    {Object.entries(overview.listings.by_status || {}).map(([st, cnt]) => {
                      const pct = overview.listings.total
                        ? Math.round((cnt / overview.listings.total) * 100)
                        : 0
                      return (
                        <div key={st}>
                          <div className="flex justify-between text-xs font-semibold mb-1">
                            <span className="capitalize">{st.replace(/_/g, ' ')}</span>
                            <span>
                              {cnt} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-[#22C55E] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
                  <h3 className="font-bold text-[#1E293B]">Requests by Status</h3>
                  <div className="mt-4 space-y-3">
                    {Object.entries(overview.requests.by_status || {}).map(([st, cnt]) => {
                      const pct = overview.requests.total
                        ? Math.round((cnt / overview.requests.total) * 100)
                        : 0
                      return (
                        <div key={st}>
                          <div className="flex justify-between text-xs font-semibold mb-1">
                            <span className="capitalize">{st.replace(/_/g, ' ')}</span>
                            <span>
                              {cnt} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-[#166534] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'ai_matches' && (
            <AdminAIRecommendations onMatchApproved={loadAll} />
          )}

          {tab === 'verifications' && (
            <div className="space-y-4">
              {verifications.length === 0 ? (
                <div className="rounded-2xl bg-white p-10 text-center text-slate-500">
                  No verification submissions found.
                </div>
              ) : (
                verifications.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={v.status} />
                        <span className="text-xs font-semibold uppercase text-[#166534]">
                          {v.organization_type}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-[#1E293B]">{v.organization_name}</h3>
                      <p className="text-xs text-slate-600">
                        Account: {v.user_email} • Reg No: <strong>{v.registration_number}</strong>
                      </p>
                      {v.address && <p className="text-xs text-slate-500">{v.address}</p>}
                      {v.document_preview_url && (
                        <a
                          href={v.document_preview_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#166534] hover:underline pt-1"
                        >
                          View Registration Document
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>

                    {v.status === 'pending' && (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          placeholder="Review notes..."
                          value={reviewNotes[v.id] || ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [v.id]: e.target.value }))
                          }
                          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleReviewVerification(v.id, 'approved')}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#166534] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReviewVerification(v.id, 'rejected')}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-4 py-2 text-xs font-semibold text-red-600 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'users' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-[#166534]" />
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="">All Roles</option>
                  <option value="donor">Donors</option>
                  <option value="recipient">Recipients</option>
                  <option value="volunteer">Volunteers</option>
                  <option value="admin">Admins</option>
                </select>
              </div>

              {/* Mobile Card View */}
              <div className="space-y-3 md:hidden">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-[#1E293B] truncate">
                          {u.profile?.organization_name || u.profile?.full_name || u.username}
                        </p>
                        <p className="text-xs text-slate-500 break-all">{u.email}</p>
                      </div>
                      <StatusBadge status={u.is_active ? 'approved' : 'rejected'} />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span className="capitalize font-semibold text-[#166534]">{u.role}</span>
                      <span>• {u.profile?.city || 'No city'}</span>
                      <span>• {u.is_verified ? 'Verified' : 'Unverified'}</span>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleToggleUser(u.id, 'is_verified', !u.is_verified)}
                        className="flex-1 min-h-[38px] rounded-xl border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-[#166534] hover:bg-emerald-50 cursor-pointer"
                      >
                        {u.is_verified ? 'Unverify' : 'Verify'}
                      </button>
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleToggleUser(u.id, 'is_active', !u.is_active)}
                          className="flex-1 min-h-[38px] rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {u.is_active ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop & Tablet Table View */}
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-emerald-100 bg-white shadow-sm">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F8FAF7] text-xs font-bold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">User / Org</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">City</th>
                      <th className="px-4 py-3">Verified</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#1E293B]">
                            {u.profile?.organization_name || u.profile?.full_name || u.username}
                          </p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </td>
                        <td className="px-4 py-3 capitalize font-medium">{u.role}</td>
                        <td className="px-4 py-3 text-slate-600">{u.profile?.city || '—'}</td>
                        <td className="px-4 py-3">
                          {u.is_verified ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534]">
                              <ShieldCheck className="h-4 w-4 text-[#22C55E]" />
                              Yes
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                              <ShieldAlert className="h-4 w-4" />
                              No
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={u.is_active ? 'approved' : 'rejected'} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleUser(u.id, 'is_verified', !u.is_verified)}
                              className="rounded-lg border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-[#166534] hover:bg-emerald-50 cursor-pointer"
                            >
                              {u.is_verified ? 'Unverify' : 'Verify'}
                            </button>
                            {u.role !== 'admin' && (
                              <button
                                type="button"
                                onClick={() => handleToggleUser(u.id, 'is_active', !u.is_active)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                {u.is_active ? 'Suspend' : 'Activate'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'listings' && (
            <>
              <div className="space-y-3 md:hidden">
                {listings.map((l) => (
                  <div
                    key={l.id}
                    className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#1E293B]">{l.title}</p>
                        <p className="text-xs text-slate-500">
                          {l.donor_organization || l.donor_name}
                        </p>
                      </div>
                      <StatusBadge status={l.status} />
                    </div>
                    <p className="text-xs font-semibold text-[#166534]">
                      Qty: {l.available_quantity} / {l.total_quantity} {l.unit}
                    </p>
                    <p className="text-xs text-slate-500">
                      Expires: {new Date(l.expires_at).toLocaleString()}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleDeleteListing(l.id)}
                      className="w-full min-h-[38px] inline-flex items-center justify-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove Listing
                    </button>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto rounded-2xl border border-emerald-100 bg-white shadow-sm">
                <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAF7] text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Listing</th>
                    <th className="px-4 py-3">Donor</th>
                    <th className="px-4 py-3">Qty (Avail/Total)</th>
                    <th className="px-4 py-3">Expires</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {listings.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 font-semibold text-[#1E293B]">{l.title}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {l.donor_organization || l.donor_name}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#166534]">
                        {l.available_quantity} / {l.total_quantity} {l.unit}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(l.expires_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={l.status} />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleDeleteListing(l.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}

          {tab === 'requests' && (
            <>
              <div className="space-y-3 md:hidden">
                {requests.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-[#1E293B]">{r.listing_title}</p>
                      <StatusBadge status={r.status} />
                    </div>
                    <p className="text-xs text-slate-600">
                      Donor: <strong>{r.donor_name}</strong> → Recipient:{' '}
                      <strong>{r.recipient_name}</strong>
                    </p>
                    <p className="text-xs font-bold text-[#166534]">
                      Qty: {r.requested_quantity} {r.listing_unit}
                    </p>
                    {r.status === 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleCompleteRequest(r.id)}
                        className="w-full min-h-[38px] rounded-xl bg-[#22C55E] px-3 py-1.5 text-xs font-bold text-[#0f3d21] cursor-pointer"
                      >
                        Mark Complete
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto rounded-2xl border border-emerald-100 bg-white shadow-sm">
                <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAF7] text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Food</th>
                    <th className="px-4 py-3">Donor</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Qty</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-semibold">{r.listing_title}</td>
                      <td className="px-4 py-3 text-slate-600">{r.donor_name}</td>
                      <td className="px-4 py-3 text-slate-600">{r.recipient_name}</td>
                      <td className="px-4 py-3 font-bold text-[#166534]">
                        {r.requested_quantity} {r.listing_unit}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-4 py-3">
                        {r.status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleCompleteRequest(r.id)}
                            className="rounded-lg bg-[#22C55E] px-2.5 py-1 text-xs font-bold text-[#0f3d21] cursor-pointer"
                          >
                            Complete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}

          {tab === 'complaints' && (
            <div className="space-y-4">
              {complaints.length === 0 ? (
                <div className="rounded-2xl bg-white p-10 text-center text-slate-500">
                  No complaints logged.
                </div>
              ) : (
                complaints.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-[#1E293B]">{c.subject}</h3>
                        <p className="text-xs text-slate-500">
                          From {c.reporter_name} ({c.reporter_email}) • Category:{' '}
                          {c.category.replace(/_/g, ' ')}
                        </p>
                      </div>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="text-sm text-slate-700">{c.description}</p>

                    {c.responses?.length > 0 && (
                      <div className="space-y-2 border-t border-slate-100 pt-3">
                        {c.responses.map((r) => (
                          <div key={r.id} className="rounded-xl bg-[#F8FAF7] p-3 text-xs">
                            <span className="font-bold text-[#166534]">{r.responder_name}: </span>
                            <span>{r.message}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        placeholder="Write moderation response..."
                        value={complaintReplies[c.id] || ''}
                        onChange={(e) =>
                          setComplaintReplies((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleRespondComplaint(c.id, 'in_review')}
                        className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 cursor-pointer"
                      >
                        Mark In Review
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondComplaint(c.id, 'resolved')}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#166534] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Resolve
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'contacts' && (
            <div className="space-y-3">
              {contacts.length === 0 ? (
                <div className="rounded-2xl bg-white p-10 text-center text-slate-500">
                  No contact messages yet.
                </div>
              ) : (
                contacts.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-emerald-100 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-[#166534]" />
                        <h4 className="font-bold text-[#1E293B]">{m.subject}</h4>
                        <StatusBadge status={m.is_resolved ? 'resolved' : 'open'} />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {m.name} ({m.email}) • {new Date(m.created_at).toLocaleString()}
                      </p>
                      <p className="mt-2 text-sm text-slate-700">{m.message}</p>
                    </div>
                    {!m.is_resolved && (
                      <button
                        type="button"
                        onClick={() => handleResolveContact(m.id)}
                        className="shrink-0 rounded-xl bg-[#166534] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                      >
                        Mark Resolved
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  )
}
