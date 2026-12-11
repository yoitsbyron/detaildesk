import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function PhotoLightbox({ photos, index, onClose, onNavigate }) {
  const photo   = photos[index]
  const hasPrev = index > 0
  const hasNext = index < photos.length - 1

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape')                     onClose()
      if (e.key === 'ArrowLeft'  && hasPrev)      onNavigate(index - 1)
      if (e.key === 'ArrowRight' && hasNext)      onNavigate(index + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, hasPrev, hasNext, onClose, onNavigate])

  if (!photo) return null

  const typeColor = photo.photo_type === 'after'
    ? 'border-green-200 bg-green-50 text-ok'
    : 'border-accent/40 bg-accent-tint text-accent'

  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col bg-black/97 backdrop-blur-sm">

      {/* Top bar */}
      <div className="flex shrink-0 items-center justify-between px-4 py-3 md:px-6">
        <div className="flex items-center gap-3">
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${typeColor}`}>
            {photo.photo_type ?? 'Photo'}
          </span>
          {photo.created_at && (
            <span className="text-xs text-muted">{fmtDate(photo.created_at)}</span>
          )}
          {photos.length > 1 && (
            <span className="text-xs text-muted">{index + 1} / {photos.length}</span>
          )}
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-2 text-ink-2 hover:bg-ink/5 hover:text-ink transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      {/* Image */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-12 md:px-16">
        {hasPrev && (
          <button
            onClick={() => onNavigate(index - 1)}
            className="absolute left-2 md:left-4 flex h-10 w-10 items-center justify-center rounded-full bg-ink/5 text-ink hover:bg-ink/10 transition-colors"
          >
            <ChevronLeft size={22} />
          </button>
        )}

        <img
          src={photo.src}
          alt={`${photo.photo_type} photo`}
          className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
          draggable={false}
        />

        {hasNext && (
          <button
            onClick={() => onNavigate(index + 1)}
            className="absolute right-2 md:right-4 flex h-10 w-10 items-center justify-center rounded-full bg-ink/5 text-ink hover:bg-ink/10 transition-colors"
          >
            <ChevronRight size={22} />
          </button>
        )}
      </div>

      {/* Caption */}
      {photo.caption && (
        <div className="shrink-0 border-t border-line px-6 py-3 text-center">
          <p className="text-sm text-ink italic">{photo.caption}</p>
        </div>
      )}

      {/* Thumbnail strip */}
      {photos.length > 1 && (
        <div className="shrink-0 flex items-center justify-center gap-1.5 px-4 pb-4 pt-3 overflow-x-auto">
          {photos.map((p, i) => (
            <button
              key={p.id}
              onClick={() => onNavigate(i)}
              className={`relative shrink-0 h-12 w-12 overflow-hidden rounded-lg border-2 transition-all ${
                i === index
                  ? 'border-white opacity-100 scale-105'
                  : 'border-line opacity-45 hover:opacity-75'
              }`}
            >
              <img src={p.src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  )
}
