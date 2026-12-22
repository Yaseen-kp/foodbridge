import { useEffect, useState } from 'react'
import { FileCheck2, LocateFixed, Save, ShieldCheck } from 'lucide-react'
import { LocationPickerMap } from '../components/LeafletMap'
import { StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { extractErrorMessage } from '../services/api'
import { authService } from '../services/authService'
import { donationService, getBrowserLocationWithAddress } from '../services/donationService'

export function ProfileSettingsPage() {
  const { user, refreshUser } = useAuth()
  const { showToast } = useToast()

  const [profileForm, setProfileForm] = useState({
    full_name: user?.profile?.full_name || '',
    organization_name: user?.profile?.organization_name || '',
    entity_type: user?.profile?.entity_type || 'individual',
    phone: user?.phone || '',
    city: user?.profile?.city || '',
    address: user?.profile?.address || '',
    bio: user?.profile?.bio || '',
    people_count: user?.profile?.people_count ?? '',
    dietary_preference: user?.profile?.dietary_preference || 'both',
    urgency_level: user?.profile?.urgency_level || 'medium',
    latitude: user?.profile?.latitude ? Number(user.profile.latitude) : 9.9816,
    longitude: user?.profile?.longitude ? Number(user.profile.longitude) : 76.2999,
  })
  const [savingProfile, setSavingProfile] = useState(false)
  const [locating, setLocating] = useState(false)

  const [verifications, setVerifications] = useState([])
  const [verForm, setVerForm] = useState({
    organization_name: user?.profile?.organization_name || '',
    organization_type:
      user?.role === 'recipient' ? 'orphanage' : 'restaurant',
    registration_number: '',
    contact_person: user?.profile?.full_name || '',
    address: user?.profile?.address || '',
    document_url: '',
  })
  const [docFile, setDocFile] = useState(null)
  const [submittingVer, setSubmittingVer] = useState(false)

  const loadVerifications = async () => {
    try {
      const data = await authService.getMyVerifications()
      setVerifications(data.results || data || [])
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadVerifications()
  }, [])

  const handleMapLocationChange = async (lat, lng) => {
    setProfileForm((p) => ({ ...p, latitude: lat, longitude: lng }))
    try {
      const geo = await donationService.reverseGeocode(lat, lng)
      setProfileForm((p) => ({
        ...p,
        latitude: lat,
        longitude: lng,
        address: geo.address || p.address,
        city: geo.city || p.city,
      }))
    } catch {
      // ignore
    }
  }

  const handleUseMyLocation = async () => {
    setLocating(true)
    try {
      const loc = await getBrowserLocationWithAddress()
      setProfileForm((p) => ({
        ...p,
        latitude: loc.lat,
        longitude: loc.lng,
        address: loc.address || p.address,
        city: loc.city || p.city,
      }))
      showToast(
        loc.address ? 'Location, address, and city updated!' : 'GPS coordinates updated!'
      )
    } catch {
      showToast('Could not read GPS location. Click the map to set pin.', 'info')
    } finally {
      setLocating(false)
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSavingProfile(true)
    try {
      const payload = {
        ...profileForm,
        people_count:
          profileForm.people_count !== '' && profileForm.people_count != null
            ? Number(profileForm.people_count)
            : null,
      }
      await authService.updateMe(payload)
      await refreshUser()
      showToast('Profile saved!')
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleSubmitVerification = async (e) => {
    e.preventDefault()
    setSubmittingVer(true)
    try {
      const fd = new FormData()
      Object.entries(verForm).forEach(([k, v]) => {
        if (v) fd.append(k, v)
      })
      if (docFile) fd.append('document_file', docFile)

      await authService.submitVerification(fd)
      showToast('Verification request submitted for admin review!')
      setVerForm((prev) => ({ ...prev, registration_number: '', document_url: '' }))
      setDocFile(null)
      loadVerifications()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSubmittingVer(false)
    }
  }

  return (
    <DashboardLayout
      title="Profile & Organization Verification"
      subtitle="Manage your contact details, pickup/delivery location pin, and official verification documents."
    >
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="rounded-3xl border border-emerald-100 bg-white p-6 sm:p-8 shadow-sm space-y-4"
        >
          <h2 className="text-xl font-bold text-[#1E293B]">Account Profile</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={profileForm.full_name}
                onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
              <input
                type="text"
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Organization Name
              </label>
              <input
                type="text"
                value={profileForm.organization_name}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, organization_name: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
              <input
                type="text"
                value={profileForm.city}
                onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Address</label>
            <input
              type="text"
              value={profileForm.address}
              onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          {user?.role === 'recipient' && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  People / Residents
                </label>
                <input
                  type="number"
                  min={1}
                  value={profileForm.people_count}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, people_count: e.target.value })
                  }
                  placeholder="e.g. 65"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Dietary Preference
                </label>
                <select
                  value={profileForm.dietary_preference}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, dietary_preference: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="both">Veg &amp; Non-Veg</option>
                  <option value="veg">Vegetarian Only</option>
                  <option value="non_veg">Non-Veg Preferred</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Urgency Level
                </label>
                <select
                  value={profileForm.urgency_level}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, urgency_level: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Bio / About</label>
            <textarea
              rows={2}
              value={profileForm.bio}
              onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600">Location Pin</label>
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
              latitude={profileForm.latitude}
              longitude={profileForm.longitude}
              onChange={handleMapLocationChange}
              height="200px"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#14532d] disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        {/* Organization Verification */}
        <div className="space-y-6">
          <form
            onSubmit={handleSubmitVerification}
            className="rounded-3xl border border-emerald-100 bg-white p-6 sm:p-8 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#166534]" />
              <h2 className="text-xl font-bold text-[#1E293B]">Organization Verification</h2>
            </div>
            <p className="text-xs text-slate-500">
              Orphanages, hostels, NGOs, and food businesses can submit registration details for
              Admin approval and a verified trust badge.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Organization Name *
                </label>
                <input
                  type="text"
                  required
                  value={verForm.organization_name}
                  onChange={(e) =>
                    setVerForm({ ...verForm, organization_name: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Organization Type *
                </label>
                <select
                  value={verForm.organization_type}
                  onChange={(e) =>
                    setVerForm({ ...verForm, organization_type: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="orphanage">Orphanage</option>
                  <option value="hostel">Hostel</option>
                  <option value="ngo">NGO</option>
                  <option value="restaurant">Restaurant</option>
                  <option value="caterer">Caterer</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Registration / License No *
                </label>
                <input
                  type="text"
                  required
                  value={verForm.registration_number}
                  onChange={(e) =>
                    setVerForm({ ...verForm, registration_number: e.target.value })
                  }
                  placeholder="e.g. NGO-KA-2025-1234"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Contact Person
                </label>
                <input
                  type="text"
                  value={verForm.contact_person}
                  onChange={(e) => setVerForm({ ...verForm, contact_person: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Document URL (or upload file below)
              </label>
              <input
                type="url"
                value={verForm.document_url}
                onChange={(e) => setVerForm({ ...verForm, document_url: e.target.value })}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Upload Certificate / ID (optional)
              </label>
              <input
                type="file"
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600"
              />
            </div>

            <button
              type="submit"
              disabled={submittingVer}
              className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#14532d] disabled:opacity-60 cursor-pointer"
            >
              <FileCheck2 className="h-4 w-4" />
              {submittingVer ? 'Submitting...' : 'Submit for Verification'}
            </button>
          </form>

          <div className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm">
            <h3 className="font-bold text-[#1E293B]">Verification History</h3>
            <div className="mt-3 space-y-2.5">
              {verifications.length === 0 ? (
                <p className="text-xs text-slate-500">No verification submissions yet.</p>
              ) : (
                verifications.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-xl border border-slate-100 bg-[#F8FAF7] p-3.5 text-xs flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-bold text-[#1E293B]">{v.organization_name}</p>
                      <p className="text-slate-500">Reg: {v.registration_number}</p>
                      {v.admin_notes && (
                        <p className="mt-1 text-slate-700">Admin note: {v.admin_notes}</p>
                      )}
                    </div>
                    <StatusBadge status={v.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
