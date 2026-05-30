import { useState } from 'react'
import { createPortal } from 'react-dom'
import { MapPin, X } from 'lucide-react'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function isTouchDevice() {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0
}

const NAV_OPTIONS = [
  {
    label: 'Apple Maps',
    emoji: '🗺️',
    color: 'bg-blue-500/10 text-blue-400',
    url:   (a) => `maps://maps.apple.com/?q=${encodeURIComponent(a)}`,
  },
  {
    label: 'Google Maps',
    emoji: '📍',
    color: 'bg-red-500/10 text-red-400',
    url:   (a) => `https://maps.google.com/?q=${encodeURIComponent(a)}`,
  },
  {
    label: 'Waze',
    emoji: '🚗',
    color: 'bg-teal-500/10 text-teal-400',
    url:   (a) => `https://waze.com/ul?q=${encodeURIComponent(a)}`,
  },
]

// ─── Bottom sheet ─────────────────────────────────────────────────────────────

function MapsSheet({ address, onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-[#0f1117] shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/5 px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-white">Open in Maps</p>
            <p className="mt-0.5 text-xs text-slate-500 leading-snug">{address}</p>
          </div>
          <button
            onClick={onClose}
            className="ml-3 shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Options */}
        <div className="py-1">
          {NAV_OPTIONS.map(opt => (
            <a
              key={opt.label}
              href={opt.url(address)}
              onClick={onClose}
              className="flex items-center gap-3.5 px-5 py-3.5 hover:bg-white/[0.03] active:bg-white/[0.06] transition-colors"
            >
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${opt.color}`}>
                <span className="text-lg leading-none">{opt.emoji}</span>
              </div>
              <span className="text-sm font-medium text-slate-200">{opt.label}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── Public component ─────────────────────────────────────────────────────────

/**
 * Renders a tappable address with MapPin icon.
 * - Mobile: opens a nav-app picker sheet (Apple Maps, Google Maps, Waze)
 * - Desktop: opens Google Maps in a new tab
 */
export function AddressLink({ address, iconSize = 12, className = '' }) {
  const [open, setOpen] = useState(false)

  if (!address) return null

  const handleClick = () => {
    if (isTouchDevice()) {
      setOpen(true)
    } else {
      window.open(
        `https://maps.google.com/?q=${encodeURIComponent(address)}`,
        '_blank',
        'noopener,noreferrer',
      )
    }
  }

  return (
    <>
      <button
        onClick={handleClick}
        className={`flex items-start gap-1.5 text-left transition-colors hover:text-blue-400 active:opacity-70 ${className}`}
      >
        <MapPin size={iconSize} className="shrink-0 mt-0.5" />
        <span>{address}</span>
      </button>

      {open && createPortal(
        <MapsSheet address={address} onClose={() => setOpen(false)} />,
        document.body,
      )}
    </>
  )
}
