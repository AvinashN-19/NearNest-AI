import { CheckCircle2, Info } from 'lucide-react'
import { useApp } from '../context/AppContext'

export default function Toast() {
  const { toast } = useApp()
  if (!toast) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 z-[120] -translate-x-1/2 px-4 w-full max-w-sm pointer-events-none"
    >
      <div className="animate-fade-up flex items-center gap-2.5 rounded-full border border-[#C69B60]/40 bg-[#10251F]/96 px-5 py-3 text-sm font-medium text-[#F6F3EB] shadow-[0_14px_40px_rgba(16,37,31,0.38)] backdrop-blur-xl">
        {toast.tone === 'neutral' ? (
          <Info className="h-4.5 w-4.5 shrink-0 text-[#E9DFC9]" />
        ) : (
          <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[#C69B60]" />
        )}
        <span className="truncate">{toast.message}</span>
      </div>
    </div>
  )
}
