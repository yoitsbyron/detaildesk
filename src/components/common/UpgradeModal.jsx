import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'

const REASONS = {
  clients:           { title: "Client limit reached",    body: "Free plan includes up to 5 clients. Upgrade to Pro for unlimited clients." },
  bookings:          { title: "Booking limit reached",   body: "Free plan includes up to 10 bookings. Upgrade to Pro for unlimited bookings." },
  estimates:         { title: "Estimate limit reached",  body: "Free plan includes up to 5 estimates. Upgrade to Pro for unlimited estimates." },
  conditionReports:  { title: "Pro feature",             body: "Condition reports are available on the Pro plan." },
  jobPhotos:         { title: "Pro feature",             body: "Before/after photo uploads are available on the Pro plan." },
  shareableEstimates:{ title: "Pro feature",             body: "Shareable estimate links are available on the Pro plan." },
  publicBookingLink: { title: "Pro feature",             body: "Your public booking page is available on the Pro plan." },
  emailInvoices:     { title: "Pro feature",             body: "Sending invoices by email is available on the Pro plan." },
}

export default function UpgradeModal({ reason, onClose }) {
  const navigate = useNavigate()
  if (!reason) return null

  const { title, body } = REASONS[reason] ?? {
    title: "Upgrade to Pro",
    body:  "This feature is available on the Pro plan.",
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-ink/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-card border border-line bg-surface p-6 shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink transition-colors"
        >
          <X size={15} />
        </button>

        <h2 className="mt-4 text-base font-semibold text-ink">{title}</h2>
        <p className="mt-1.5 text-sm text-ink-2 leading-relaxed">{body}</p>

        <div className="mt-5 flex gap-3">
          <button
            onClick={() => { onClose(); navigate('/upgrade') }}
            className="flex-1 rounded-xl bg-accent py-2.5 text-sm font-semibold text-white hover:bg-accent-hover transition-all"
          >
            Upgrade to Pro
          </button>
          <button
            onClick={onClose}
            className="rounded-xl border border-line bg-canvas px-4 py-2.5 text-sm font-medium text-ink hover:bg-ink/5 transition-colors"
          >
            Not now
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
