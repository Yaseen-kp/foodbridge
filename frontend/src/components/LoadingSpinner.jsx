export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3 text-slate-500">
      <div className="h-9 w-9 animate-spin rounded-full border-3 border-emerald-200 border-t-[#166534]" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  )
}
