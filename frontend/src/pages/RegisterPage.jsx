import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LocateFixed, UserPlus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { extractErrorMessage } from '../services/api'
import { getDashboardPath } from '../routes/rolePaths'
import { getBrowserLocationWithAddress } from '../services/donationService'

const DONOR_ENTITIES = [
  { value: 'individual', label: 'Individual Donor' },
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'caterer', label: 'Caterer' },
  { value: 'event_organizer', label: 'Event Organizer' },
]

const RECIPIENT_ENTITIES = [
  { value: 'orphanage', label: 'Orphanage' },
  { value: 'hostel', label: 'Hostel' },
  { value: 'ngo', label: 'NGO / Shelter' },
  { value: 'individual', label: 'Individual' },
]

const VOLUNTEER_ENTITIES = [
  { value: 'individual', label: 'Individual Volunteer' },
  { value: 'ngo', label: 'NGO / Volunteer Group' },
]

export function RegisterPage() {
  const { register } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    role: 'donor',
    entity_type: 'restaurant',
    full_name: '',
    organization_name: '',
    email: '',
    phone: '',
    city: '',
    address: '',
    people_count: '',
    dietary_preference: 'both',
    urgency_level: 'medium',
    latitude: null,
    longitude: null,
    password: '',
    confirm_password: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [locating, setLocating] = useState(false)

  const entityOptions =
    form.role === 'donor'
      ? DONOR_ENTITIES
      : form.role === 'volunteer'
        ? VOLUNTEER_ENTITIES
        : RECIPIENT_ENTITIES

  const handleRoleChange = (role) => {
    setForm((prev) => ({
      ...prev,
      role,
      entity_type:
        role === 'donor' ? 'restaurant' : role === 'volunteer' ? 'individual' : 'orphanage',
    }))
  }

  const handleLocate = async () => {
    setLocating(true)
    try {
      const loc = await getBrowserLocationWithAddress()
      setForm((prev) => ({
        ...prev,
        latitude: loc.lat,
        longitude: loc.lng,
        address: loc.address || prev.address,
        city: loc.city || prev.city,
      }))
      showToast(loc.address ? 'Address and city filled from your location!' : 'Location detected!')
    } catch {
      showToast('Could not detect location automatically. Please type your city and address.', 'info')
    } finally {
      setLocating(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match.')
      return
    }
    setLoading(true)
    try {
      const payload = {
        ...form,
        people_count:
          form.role === 'recipient' && form.people_count !== ''
            ? Number(form.people_count)
            : null,
      }
      const user = await register(payload)
      showToast('Account created successfully!')
      navigate(getDashboardPath(user.role), { replace: true })
    } catch (err) {
      const msg = extractErrorMessage(err)
      setError(msg)
      showToast(msg, 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="rounded-3xl border border-emerald-100 bg-white p-6 sm:p-10 shadow-sm">
        <h1 className="text-3xl font-extrabold text-[#1E293B]">Join Food Bridge</h1>
        <p className="mt-1 text-sm text-slate-500">
          Register as a food donor, recipient organization, or delivery volunteer. Admin accounts
          cannot be publicly registered.
        </p>

        {/* Role Selector */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: 'donor',
              title: 'Donate Food',
              sub: 'Restaurants, caterers, events, individuals',
            },
            {
              id: 'recipient',
              title: 'Receive Food',
              sub: 'Orphanages, hostels, NGOs, individuals',
            },
            {
              id: 'volunteer',
              title: 'Volunteer Delivery',
              sub: 'Pick up & deliver food to recipients',
            },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleRoleChange(opt.id)}
              className={`rounded-2xl border-2 p-4 text-left transition cursor-pointer ${
                form.role === opt.id
                  ? 'border-[#166534] bg-emerald-50/70'
                  : 'border-slate-200 hover:border-emerald-200'
              }`}
            >
              <p className="font-bold text-sm text-[#1E293B]">{opt.title}</p>
              <p className="mt-0.5 text-xs text-slate-500">{opt.sub}</p>
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Account Category *
              </label>
              <select
                value={form.entity_type}
                onChange={(e) => setForm({ ...form, entity_type: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
              >
                {entityOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Organization / Kitchen Name
              </label>
              <input
                type="text"
                value={form.organization_name}
                onChange={(e) => setForm({ ...form, organization_name: e.target.value })}
                placeholder="Optional for individuals"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Phone Number</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
              />
            </div>
          </div>

          {form.role === 'recipient' && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  People / Residents{' '}
                  {['orphanage', 'hostel', 'ngo'].includes(form.entity_type) ? '*' : '(optional)'}
                </label>
                <input
                  type="number"
                  min={1}
                  required={['orphanage', 'hostel', 'ngo'].includes(form.entity_type)}
                  value={form.people_count}
                  onChange={(e) => setForm({ ...form, people_count: e.target.value })}
                  placeholder="e.g. 60"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Dietary Requirement
                </label>
                <select
                  value={form.dietary_preference}
                  onChange={(e) => setForm({ ...form, dietary_preference: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
                >
                  <option value="both">Veg &amp; Non-Veg</option>
                  <option value="veg">Vegetarian Only</option>
                  <option value="non_veg">Non-Veg Preferred</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Food Need Urgency
                </label>
                <select
                  value={form.urgency_level}
                  onChange={(e) => setForm({ ...form, urgency_level: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
                >
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical / Immediate</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-slate-600">Address</label>
              <button
                type="button"
                disabled={locating}
                onClick={handleLocate}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#166534] hover:underline disabled:opacity-60 cursor-pointer"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {locating ? 'Locating...' : 'Use My Location'}
              </button>
            </div>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Street, neighborhood, landmark"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Confirm Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={form.confirm_password}
                onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] py-3 text-sm font-bold text-white hover:bg-[#14532d] disabled:opacity-60 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            {loading ? 'Creating Account...' : 'Create Food Bridge Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-[#166534] hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  )
}
