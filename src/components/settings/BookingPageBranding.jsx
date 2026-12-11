import { useState, useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Phone, Upload, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { brandStyle, isUsableBrandColor, BRAND_PRESETS } from '../../lib/brand'

const MAX_LOGO_BYTES = 2 * 1024 * 1024
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp']

// "Your booking page" in Settings: logo, brand color and service area that
// customers see at the top of /book/:slug. Styled like the rest of Settings
// (dark) until Settings itself is redesigned; the preview uses the new look.
export default function BookingPageBranding({ user, businessName, phone, slug }) {
  const queryClient = useQueryClient()
  const fileRef = useRef(null)
  const [form,      setForm]      = useState(null)
  const [saving,    setSaving]    = useState(false)
  const [saved,     setSaved]     = useState(false)
  const [error,     setError]     = useState(null)
  const [uploading, setUploading] = useState(false)

  // Fetched on its own so Settings still loads before patch_branding.sql is run.
  const { data, isError: unavailable } = useQuery({
    queryKey: ['branding', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('brand_color, logo_url, service_area')
        .eq('id', user.id)
        .maybeSingle()
      if (error) throw error
      return data ?? {}
    },
    enabled: !!user,
    retry: false,
  })

  useEffect(() => {
    if (!data || form) return
    setForm({
      brand_color:  data.brand_color  ?? '#2563EB',
      logo_url:     data.logo_url     ?? '',
      service_area: data.service_area ?? '',
    })
  }, [data, form])

  const set = (key, val) => { setForm(f => ({ ...f, [key]: val })); setError(null) }

  const uploadLogo = async (file) => {
    if (!file) return
    if (!LOGO_TYPES.includes(file.type)) { setError('Logo must be a PNG, JPG or WebP image.'); return }
    if (file.size > MAX_LOGO_BYTES)     { setError('Logo must be under 2 MB.'); return }
    setUploading(true)
    setError(null)
    // shortcut: old logo files are left in storage on replace, clean up if storage cost ever matters.
    const path = `${user.id}/logo-${Date.now()}.${file.type.split('/')[1]}`
    const { error: upErr } = await supabase.storage.from('branding').upload(path, file, { contentType: file.type })
    if (upErr) {
      console.error('[BookingPageBranding] logo upload failed:', upErr)
      setError('Logo upload failed. Please try again.')
    } else {
      set('logo_url', supabase.storage.from('branding').getPublicUrl(path).data.publicUrl)
    }
    setUploading(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  const save = async () => {
    const color = form.brand_color.trim()
    const area  = form.service_area.trim()
    if (!isUsableBrandColor(color)) { setError('Pick a darker color so white text on your buttons stays readable.'); return }
    if (area.length > 60) { setError('Keep your service area under 60 characters.'); return }
    setSaving(true)
    setError(null)
    const { error: saveErr } = await supabase
      .from('profiles')
      .upsert({ id: user.id, brand_color: color, logo_url: form.logo_url || null, service_area: area || null })
    if (saveErr) {
      setError('Save failed. Please try again.')
    } else {
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
      queryClient.invalidateQueries({ queryKey: ['branding', user.id] })
    }
    setSaving(false)
  }

  if (unavailable) {
    return (
      <p className="mx-6 my-4 rounded-xl border border-amber-500/20 bg-amber-500/5 px-3.5 py-2.5 text-xs text-amber-400">
        Booking page branding isn't set up on this account yet.
      </p>
    )
  }
  if (!form) return <p className="px-6 py-4 text-xs text-slate-500">Loading…</p>

  const colorOk = isUsableBrandColor(form.brand_color)
  const name = businessName || 'Your business'
  const initials = name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()

  return (
    <div className="px-6 py-4 space-y-5">
      <p className="text-xs text-slate-500 leading-relaxed">
        This is what customers see at the top of your booking page. Your business name and phone come from Account above.
      </p>

      {/* Logo */}
      <div>
        <p className="mb-1.5 text-xs font-medium text-slate-400">Logo</p>
        <div className="flex items-center gap-3">
          {form.logo_url
            ? <img src={form.logo_url} alt="Your logo" className="h-12 w-12 rounded-full bg-white object-cover" />
            : <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-sm font-bold text-slate-300">{initials}</span>}
          <input ref={fileRef} type="file" accept={LOGO_TYPES.join(',')} className="sr-only" id="logo-upload" onChange={e => uploadLogo(e.target.files?.[0])} />
          <label htmlFor="logo-upload" className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 focus-within:ring-2 focus-within:ring-blue-500/40">
            <Upload size={12} />{uploading ? 'Uploading…' : form.logo_url ? 'Replace' : 'Upload logo'}
          </label>
          {form.logo_url && (
            <button type="button" onClick={() => set('logo_url', '')} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-slate-500 hover:bg-red-500/10 hover:text-red-400">
              <Trash2 size={12} />Remove
            </button>
          )}
        </div>
        <p className="mt-1.5 text-xs text-slate-600">Square works best. PNG, JPG or WebP, under 2 MB.</p>
      </div>

      {/* Brand color */}
      <div>
        <p className="mb-1.5 text-xs font-medium text-slate-400">Brand color</p>
        <div className="flex flex-wrap items-center gap-2">
          {BRAND_PRESETS.map(c => (
            <button
              key={c}
              type="button"
              onClick={() => set('brand_color', c)}
              aria-label={`Use ${c}`}
              aria-pressed={form.brand_color.toLowerCase() === c.toLowerCase()}
              className="flex h-8 w-8 items-center justify-center rounded-full ring-offset-2 ring-offset-dark-surface aria-pressed:ring-2 aria-pressed:ring-white"
              style={{ backgroundColor: c }}
            >
              {form.brand_color.toLowerCase() === c.toLowerCase() && <Check size={14} className="text-white" />}
            </button>
          ))}
          <label className="ml-1 flex items-center gap-2 text-xs text-slate-400">
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(form.brand_color) ? form.brand_color : '#2563EB'} onChange={e => set('brand_color', e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-white/10 bg-transparent" />
            Custom
          </label>
        </div>
        {!colorOk && <p className="mt-1.5 text-xs text-amber-400">That color is too light for white button text. Pick a darker one.</p>}
      </div>

      {/* Service area */}
      <div>
        <label htmlFor="service-area" className="mb-1.5 block text-xs font-medium text-slate-400">Service area</label>
        <input
          id="service-area"
          type="text"
          maxLength={60}
          value={form.service_area}
          onChange={e => set('service_area', e.target.value)}
          placeholder="Augusta and Hallowell, ME"
          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
        />
      </div>

      {/* Preview, in the booking page's own look */}
      <div>
        <p className="mb-1.5 text-xs font-medium text-slate-400">Preview</p>
        <div style={brandStyle(form.brand_color)} className="overflow-hidden rounded-card border border-line bg-canvas text-ink">
          <BrandHeader name={name} logoUrl={form.logo_url} serviceArea={form.service_area.trim()} phone={phone} />
          <div className="p-4">
            <span className="flex w-full items-center justify-center rounded-field bg-accent py-2.5 text-sm font-semibold text-white">Request booking</span>
          </div>
        </div>
        {slug && <p className="mt-1.5 text-xs text-slate-600">Live at detaildesk.io/book/{slug}</p>}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={saving || uploading}
          className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saved ? <><Check size={14} />Saved</> : saving ? 'Saving…' : 'Save booking page'}
        </button>
        {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
      </div>
    </div>
  )
}

// Shared with the public booking page so the preview is exactly what customers see.
export function BrandHeader({ name, logoUrl, serviceArea, phone }) {
  const initials = name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-5">
        {logoUrl
          ? <img src={logoUrl} alt="" className="h-11 w-11 shrink-0 rounded-full border border-line bg-surface object-cover" />
          : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white" aria-hidden="true">{initials}</span>}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold tracking-tight">{name}</h1>
          <p className="truncate text-sm text-ink-2">{serviceArea || 'Book online and see your price now.'}</p>
        </div>
        {phone && (
          <a
            href={`tel:${phone.replace(/[^\d+]/g, '')}`}
            aria-label={`Call ${name}`}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-ink-2 hover:border-accent hover:text-accent"
          >
            <Phone size={16} />
          </a>
        )}
      </div>
    </header>
  )
}
