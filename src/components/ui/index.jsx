// Shared UI for the redesign. Every rebuilt page imports from here instead of styling raw elements.
import { useEffect } from 'react'
import { X } from 'lucide-react'

const cx = (...c) => c.filter(Boolean).join(' ')

export function Wordmark({ className = '', size = 28 }) {
  return (
    <span className={cx('inline-flex items-center gap-2 font-bold tracking-tight', className)} style={{ fontSize: size * 0.64 }}>
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#2563EB" />
        <path d="M10 8h6.2c5 0 8 3 8 8s-3 8-8 8H10V8zm4 3.6v8.8h2c2.6 0 4.1-1.6 4.1-4.4s-1.5-4.4-4.1-4.4h-2z" fill="#fff" />
      </svg>
      DetailDesk
    </span>
  )
}

const BUTTON = {
  primary: 'bg-accent text-white hover:bg-accent-hover shadow-[0_1px_2px_rgba(17,24,39,0.12)]',
  secondary: 'bg-surface text-ink border border-line hover:bg-canvas',
  ghost: 'text-ink-2 hover:bg-canvas hover:text-ink',
}

// `as` lets a router Link or <a> wear button styles.
export function Button({ as: Tag = 'button', variant = 'primary', size = 'md', className = '', ...props }) {
  return (
    <Tag
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-card font-semibold transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-50',
        size === 'lg' ? 'h-12 px-6 text-base' : size === 'sm' ? 'h-8 px-3 text-sm' : 'h-10 px-4 text-sm',
        BUTTON[variant],
        className,
      )}
      {...(Tag === 'button' && !props.type ? { type: 'button' } : {})}
      {...props}
    />
  )
}

export function Card({ as: Tag = 'div', className = '', ...props }) {
  return <Tag className={cx('rounded-card border border-line bg-surface', className)} {...props} />
}

const CHIP = {
  neutral: 'bg-canvas text-ink-2 border-line',
  ok: 'bg-green-50 text-ok border-green-200',
  warn: 'bg-amber-50 text-warn border-amber-200',
  bad: 'bg-red-50 text-bad border-red-200',
}

// Status chips only; never decoration.
export function Chip({ tone = 'neutral', className = '', ...props }) {
  return <span className={cx('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium', CHIP[tone], className)} {...props} />
}

export function Input({ label, hint, error, id, className = '', ...props }) {
  const inputId = id || props.name
  return (
    <label htmlFor={inputId} className={cx('block', className)}>
      {label && <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>}
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        className={cx(
          'h-11 w-full rounded-field border bg-surface px-3 text-base text-ink placeholder:text-muted',
          'focus:outline-none focus:ring-2 focus:ring-accent/30',
          error ? 'border-bad focus:border-bad' : 'border-line focus:border-accent',
        )}
        {...props}
      />
      {(error || hint) && <span className={cx('mt-1.5 block text-sm', error ? 'text-bad' : 'text-muted')}>{error || hint}</span>}
    </label>
  )
}

// Right-side slide-over on desktop, full-width on phones.
export function Sheet({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <div className="animate-fade-in absolute inset-0 bg-ink/30" onClick={onClose} />
      <div className="animate-slide-in-right absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-surface shadow-xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close"><X size={18} /></Button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {footer && <div className="border-t border-line px-5 py-4">{footer}</div>}
      </div>
    </div>
  )
}

export function PageTitle({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  )
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function Money({ value, className = '' }) {
  return <span className={cx('tabular', className)}>{usd.format(Number(value) || 0)}</span>
}
