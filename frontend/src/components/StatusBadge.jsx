export function StatusBadge({ status }) {
  const map = {
    available: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    partially_claimed: 'bg-amber-100 text-amber-800 border-amber-200',
    claimed: 'bg-slate-100 text-slate-700 border-slate-200',
    expired: 'bg-red-100 text-red-700 border-red-200',
    cancelled: 'bg-slate-100 text-slate-500 border-slate-200',
    pending: 'bg-amber-100 text-amber-800 border-amber-200',
    approved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    rejected: 'bg-red-100 text-red-700 border-red-200',
    completed: 'bg-green-100 text-green-800 border-green-200',
    open: 'bg-red-100 text-red-800 border-red-200',
    in_review: 'bg-amber-100 text-amber-800 border-amber-200',
    resolved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dismissed: 'bg-slate-100 text-slate-600 border-slate-200',
    awaiting_volunteer: 'bg-amber-100 text-amber-800 border-amber-200',
    accepted: 'bg-sky-100 text-sky-800 border-sky-200',
    picked_up: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    delivered: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  }

  const label = (status || '').replace(/_/g, ' ')
  const classes = map[status] || 'bg-slate-100 text-slate-700 border-slate-200'

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${classes}`}
    >
      {label}
    </span>
  )
}

export function DietaryBadge({ type }) {
  const isVeg = type === 'veg'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        isVeg
          ? 'bg-emerald-50 text-[#166534] border-emerald-200'
          : 'bg-rose-50 text-rose-700 border-rose-200'
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${isVeg ? 'bg-[#22C55E]' : 'bg-rose-500'}`}
      />
      {isVeg ? 'Veg' : 'Non-Veg'}
    </span>
  )
}
