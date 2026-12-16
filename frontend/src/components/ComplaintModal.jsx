import { useState } from 'react'
import { X } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { extractErrorMessage } from '../services/api'
import { complaintService } from '../services/complaintService'

export function ComplaintModal({ onClose, onCreated, relatedListing = null, relatedRequest = null }) {
  const { showToast } = useToast()
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState('food_quality')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await complaintService.createComplaint({
        subject,
        category,
        description,
        related_listing: relatedListing || null,
        related_request: relatedRequest || null,
      })
      showToast('Complaint submitted. Our moderation team will review it.')
      onCreated?.()
      onClose()
    } catch (err) {
      showToast(extractErrorMessage(err), 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <h3 className="text-lg font-bold text-[#1E293B]">Submit a Complaint / Report</h3>
        <p className="mt-1 text-sm text-slate-500">
          Report food safety concerns, pickup no-shows, or platform issues.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of the issue"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
            >
              <option value="food_quality">Food Quality</option>
              <option value="no_show">Pickup No-Show</option>
              <option value="mismatch">Quantity / Description Mismatch</option>
              <option value="behavior">Misconduct / Behavior</option>
              <option value="platform">Platform Issue</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Details</label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:border-[#166534] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#166534] py-2.5 text-sm font-semibold text-white hover:bg-[#14532d] disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Submitting...' : 'Submit Report'}
          </button>
        </form>
      </div>
    </div>
  )
}
