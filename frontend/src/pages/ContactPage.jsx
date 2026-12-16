import { useState } from 'react'
import { Mail, MapPin, Phone, Send } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { extractErrorMessage } from '../services/api'
import { dashboardService } from '../services/dashboardService'

export function ContactPage() {
  const { showToast } = useToast()
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await dashboardService.sendContactMessage(form)
      setSent(true)
      setForm({ name: '', email: '', subject: '', message: '' })
      showToast('Your message has been sent!')
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-5">
        <div className="lg:col-span-2 space-y-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#166534]">
              Get In Touch
            </span>
            <h1 className="mt-2 text-4xl font-extrabold text-[#1E293B]">Contact Food Bridge</h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Questions about onboarding an orphanage, restaurant partnerships, or reporting an
              issue? Send us a message and our team will respond promptly.
            </p>
          </div>

          <div className="space-y-4 rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-[#166534] mt-0.5" />
              <div>
                <p className="text-xs font-bold uppercase text-slate-400">Email</p>
                <p className="text-sm font-semibold text-[#1E293B]">support@foodbridge.org</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-5 w-5 text-[#166534] mt-0.5" />
              <div>
                <p className="text-xs font-bold uppercase text-slate-400">Helpline</p>
                <p className="text-sm font-semibold text-[#1E293B]">+91 484 412 7890</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-[#166534] mt-0.5" />
              <div>
                <p className="text-xs font-bold uppercase text-slate-400">Operations Hub</p>
                <p className="text-sm font-semibold text-[#1E293B]">
                  MG Road, Ernakulam, Kochi, Kerala
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 rounded-3xl border border-emerald-100 bg-white p-8 shadow-sm">
          <h2 className="text-xl font-bold text-[#1E293B]">Send a Message</h2>
          {sent && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
              Thank you! Your inquiry has been saved and forwarded to our admin team.
            </div>
          )}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Subject</label>
              <input
                type="text"
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Message</label>
              <textarea
                rows={5}
                required
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                className="w-full rounded-xl border border-slate-200 p-3.5 text-sm focus:border-[#166534] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-6 py-3 text-sm font-semibold text-white hover:bg-[#14532d] disabled:opacity-60 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              {submitting ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
