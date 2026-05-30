import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X, Upload, FileDown, ClipboardList, Check, Loader, Pencil, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { useServices } from '../../contexts/ServicesContext'
import { resolveServiceName } from '../../lib/resolveService'
import { generateConditionReport } from '../../lib/generateConditionReport'

// ─── Constants ────────────────────────────────────────────────────────────────

const ISSUES = [
  { id: 'scratches',      label: 'Scratches'      },
  { id: 'dents',          label: 'Dents'           },
  { id: 'paintChips',     label: 'Paint Chips'     },
  { id: 'crackedGlass',   label: 'Cracked Glass'   },
  { id: 'interiorStains', label: 'Interior Stains' },
  { id: 'odors',          label: 'Odors'           },
]

const VEHICLE_TYPES  = ['sedan', 'suv', 'truck', 'van']
const VEHICLE_LABELS = { sedan: 'Sedan', suv: 'SUV', truck: 'Truck', van: 'Van' }

const PANELS = {
  sedan: [
    'Hood', 'Roof', 'Trunk',
    'Front Bumper', 'Rear Bumper',
    'Driver Front Fender', 'Passenger Front Fender',
    'Driver Front Door', 'Passenger Front Door',
    'Driver Rear Door', 'Passenger Rear Door',
    'Driver Rear Fender', 'Passenger Rear Fender',
    'Windshield', 'Rear Glass',
  ],
  suv: [
    'Hood', 'Roof', 'Trunk',
    'Front Bumper', 'Rear Bumper',
    'Driver Front Fender', 'Passenger Front Fender',
    'Driver Front Door', 'Passenger Front Door',
    'Driver Rear Door', 'Passenger Rear Door',
    'Driver Rear Fender', 'Passenger Rear Fender',
    'Windshield', 'Rear Glass',
  ],
  truck: [
    'Hood', 'Roof', 'Bed',
    'Front Bumper', 'Rear Bumper',
    'Driver Front Fender', 'Passenger Front Fender',
    'Driver Door', 'Passenger Door',
    'Tailgate',
    'Windshield', 'Rear Glass',
  ],
  van: [
    'Hood', 'Roof',
    'Front Bumper', 'Rear Bumper',
    'Driver Front Door', 'Passenger Front Door',
    'Driver Rear Door', 'Passenger Rear Door',
    'Sliding Door', 'Rear Doors',
    'Windshield',
  ],
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function locsToMap(locs) {
  const map = {}
  ;(locs ?? []).forEach(m => {
    if (m && typeof m === 'object' && m.panel) map[m.panel] = m.note ?? ''
  })
  return map
}

function issuesWithoutMeta(raw) {
  const copy = { ...(raw ?? {}) }
  delete copy._vehicleType
  return copy
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ConditionReportModal({ booking, onClose, onReportSubmitted, onReportDeleted, onPhotosChange }) {
  const { user }     = useAuth()
  const { services } = useServices()
  const fileRef      = useRef(null)

  const [existingReport, setExistingReport] = useState(undefined)
  const [isEditing,      setIsEditing]      = useState(false)
  const [vehicleType,    setVehicleType]    = useState('sedan')
  const [panelDamage,    setPanelDamage]    = useState({})   // { [panelName]: noteString }
  const [issues,         setIssues]         = useState({})
  const [notes,          setNotes]          = useState('')
  const [photos,         setPhotos]         = useState([])
  const [submitting,     setSubmitting]     = useState(false)
  const [deleting,       setDeleting]       = useState(false)
  const [uploading,      setUploading]      = useState(false)

  const isOpen = booking != null

  // ── Load on open ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen || !user) return
    setExistingReport(undefined)
    setIsEditing(false)
    setVehicleType('sedan')
    setPanelDamage({})
    setIssues({})
    setNotes('')
    setPhotos([])

    Promise.all([
      supabase.from('condition_reports').select('*').eq('booking_id', booking.id).maybeSingle(),
      supabase.from('job_photos').select('*').eq('booking_id', booking.id).eq('photo_type', 'condition').order('created_at'),
    ]).then(([crRes, photosRes]) => {
      if (crRes.data) {
        setPanelDamage(locsToMap(crRes.data.damage_locations))
        setVehicleType(crRes.data.issues?._vehicleType ?? 'sedan')
        setIssues(issuesWithoutMeta(crRes.data.issues))
        setNotes(crRes.data.notes ?? '')
        setExistingReport(crRes.data)
      } else {
        setExistingReport(null)
      }
      const fetched = (photosRes.data ?? []).map(p => ({
        ...p,
        src: supabase.storage.from('job-photos').getPublicUrl(p.photo_url).data.publicUrl,
      }))
      setPhotos(fetched)
    })
  }, [booking?.id, user])

  // ── Panel interactions ─────────────────────────────────────────────────────
  const togglePanel = (panel) => {
    setPanelDamage(prev => {
      if (panel in prev) {
        const next = { ...prev }
        delete next[panel]
        return next
      }
      return { ...prev, [panel]: '' }
    })
  }

  const setPanelNote = (panel, note) => setPanelDamage(prev => ({ ...prev, [panel]: note }))

  const toggleIssue = (id) => setIssues(prev => ({ ...prev, [id]: !prev[id] }))

  // ── Edit mode ─────────────────────────────────────────────────────────────
  const enterEdit = () => setIsEditing(true)

  const cancelEdit = () => {
    setIsEditing(false)
    setPanelDamage(locsToMap(existingReport.damage_locations))
    setVehicleType(existingReport.issues?._vehicleType ?? 'sedan')
    setIssues(issuesWithoutMeta(existingReport.issues))
    setNotes(existingReport.notes ?? '')
  }

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!booking || !user) return
    setSubmitting(true)

    const payload = {
      damage_locations: Object.entries(panelDamage).map(([panel, note]) => ({ panel, note })),
      issues:           { ...issues, _vehicleType: vehicleType },
      notes:            notes.trim() || null,
    }

    let error
    if (existingReport?.id) {
      ;({ error } = await supabase.from('condition_reports').update(payload).eq('id', existingReport.id))
    } else {
      ;({ error } = await supabase.from('condition_reports').insert({ user_id: user.id, booking_id: booking.id, ...payload }))
    }

    if (error) {
      console.error('[ConditionReport] save failed:', error)
      setSubmitting(false)
      return
    }

    const updated = { ...(existingReport ?? {}), ...payload }
    setExistingReport(updated)
    setIsEditing(false)
    if (!existingReport?.id) onReportSubmitted?.(booking.id)
    setSubmitting(false)
  }

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!existingReport?.id || !user) return
    if (!window.confirm('Delete this condition report? This cannot be undone.')) return
    setDeleting(true)

    const { error } = await supabase.from('condition_reports').delete().eq('id', existingReport.id)
    if (error) {
      console.error('[ConditionReport] delete failed:', error)
      setDeleting(false)
      return
    }

    setExistingReport(null)
    setIsEditing(false)
    setIssues({})
    setNotes('')
    setVehicleType('sedan')
    setPanelDamage({})
    onReportDeleted?.(booking.id)
    setDeleting(false)
  }

  // ── Photo upload ──────────────────────────────────────────────────────────
  const handleUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file || !booking) return
    setUploading(true)

    const ext  = file.name.split('.').pop()
    const path = `${user.id}/${booking.id}/condition-${Date.now()}.${ext}`

    const { error: upErr } = await supabase.storage.from('job-photos').upload(path, file)
    if (upErr) {
      console.error('[ConditionReport] upload failed:', upErr)
      setUploading(false)
      return
    }

    const publicUrl = supabase.storage.from('job-photos').getPublicUrl(path).data.publicUrl
    const { data, error } = await supabase
      .from('job_photos')
      .insert({ user_id: user.id, booking_id: booking.id, photo_url: path, photo_type: 'condition', caption: '' })
      .select()
      .single()

    if (!error && data) {
      const updated = [...photos, { ...data, src: publicUrl }]
      setPhotos(updated)
      onPhotosChange?.(booking.id, updated)
    }
    setUploading(false)
    e.target.value = ''
  }

  const handleDownloadPdf = () => {
    if (!existingReport || !booking) return
    generateConditionReport({ report: existingReport, booking, clientName: booking.client ?? '—', services, photos })
  }

  if (!isOpen) return null

  const isLoading      = existingReport === undefined
  const hasReport      = existingReport != null
  const isEditMode     = !hasReport || isEditing
  const serviceName    = resolveServiceName(booking.serviceId ?? booking.service, services)
  const panels         = PANELS[vehicleType] ?? PANELS.sedan
  const selectedPanels = Object.keys(panelDamage)

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="relative flex h-full w-full md:w-[560px] flex-col bg-dark-surface border-l border-white/10 shadow-2xl animate-slide-in-right">

        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 px-6 py-5 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <ClipboardList size={16} className="text-slate-400" />
              <h2 className="text-base font-semibold text-white">Condition Report</h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">{booking.client} · {serviceName}</p>
          </div>
          <div className="flex items-center gap-2">
            {hasReport && !isEditing && (
              <button
                onClick={handleDownloadPdf}
                className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors"
              >
                <FileDown size={13} />
                PDF
              </button>
            )}
            <button onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        {isLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader size={20} className="animate-spin text-slate-500" />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

            {hasReport && !isEditing && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
                <Check size={15} className="text-emerald-400 shrink-0" />
                <p className="text-sm text-emerald-300">Condition report on file</p>
              </div>
            )}

            {/* ── Damage Zones ─────────────────────────────────────────── */}
            <section>
              <SectionLabel>Damage Zones</SectionLabel>

              {/* Vehicle type selector */}
              <div className="mb-4 flex gap-1.5">
                {VEHICLE_TYPES.map(vt => (
                  <button
                    key={vt}
                    onClick={isEditMode ? () => { setVehicleType(vt); setPanelDamage({}) } : undefined}
                    disabled={!isEditMode}
                    className={`flex-1 rounded-lg border py-1.5 text-xs font-medium transition-all ${
                      vehicleType === vt
                        ? 'border-blue-500/40 bg-blue-500/10 text-blue-300'
                        : 'border-white/10 bg-white/5 text-slate-400'
                    } ${isEditMode ? 'hover:bg-white/10 cursor-pointer' : 'cursor-default'}`}
                  >
                    {VEHICLE_LABELS[vt]}
                  </button>
                ))}
              </div>

              {/* Panel grid */}
              <div className="grid grid-cols-2 gap-2">
                {panels.map(panel => {
                  const selected = panel in panelDamage
                  const note     = panelDamage[panel] ?? ''
                  return (
                    <div
                      key={panel}
                      className={`rounded-xl border transition-colors ${
                        selected ? 'border-orange-500/40 bg-orange-500/10' : 'border-white/10 bg-white/5'
                      }`}
                    >
                      <button
                        onClick={isEditMode ? () => togglePanel(panel) : undefined}
                        disabled={!isEditMode}
                        className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left ${isEditMode ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        <div className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-all ${
                          selected ? 'border-orange-400 bg-orange-400' : 'border-slate-600 bg-transparent'
                        }`}>
                          {selected && <Check size={10} className="text-black" strokeWidth={3} />}
                        </div>
                        <span className={`text-xs font-medium leading-tight ${selected ? 'text-orange-200' : 'text-slate-400'}`}>
                          {panel}
                        </span>
                      </button>

                      {/* Note input (edit mode) */}
                      {selected && isEditMode && (
                        <div className="px-3 pb-2.5">
                          <input
                            type="text"
                            value={note}
                            onChange={e => setPanelNote(panel, e.target.value)}
                            onClick={e => e.stopPropagation()}
                            placeholder="Describe damage…"
                            className="w-full rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 outline-none focus:border-orange-500/40 focus:ring-1 focus:ring-orange-500/20"
                          />
                        </div>
                      )}

                      {/* Note display (view mode) */}
                      {selected && !isEditMode && note && (
                        <p className="px-3 pb-2.5 text-xs italic text-orange-300/70">{note}</p>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Damage summary */}
              {selectedPanels.length > 0 && (
                <div className="mt-3 rounded-xl border border-orange-500/20 bg-orange-500/5 px-4 py-3">
                  <p className="text-xs font-semibold text-orange-400">
                    {selectedPanels.length} panel{selectedPanels.length > 1 ? 's' : ''} with damage
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {selectedPanels.join(' · ')}
                  </p>
                </div>
              )}
            </section>

            {/* ── Issues Found ─────────────────────────────────────────── */}
            <section>
              <SectionLabel>Issues Found</SectionLabel>
              <div className="grid grid-cols-2 gap-2">
                {ISSUES.map(({ id, label }) => (
                  <button
                    key={id}
                    onClick={isEditMode ? () => toggleIssue(id) : undefined}
                    disabled={!isEditMode}
                    className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                      issues[id]
                        ? 'border-amber-500/40 bg-amber-500/10'
                        : 'border-white/10 bg-white/5'
                    } ${isEditMode ? 'cursor-pointer hover:bg-white/10' : 'cursor-default'}`}
                  >
                    <div className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      issues[id] ? 'border-amber-400 bg-amber-400' : 'border-slate-600 bg-transparent'
                    }`}>
                      {issues[id] && <Check size={10} className="text-black" strokeWidth={3} />}
                    </div>
                    <span className={`text-xs font-medium ${issues[id] ? 'text-amber-300' : 'text-slate-400'}`}>
                      {label}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* ── Notes ────────────────────────────────────────────────── */}
            <section>
              <SectionLabel>Notes</SectionLabel>
              {!isEditMode ? (
                <div className="min-h-[60px] whitespace-pre-wrap rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-slate-300">
                  {existingReport.notes || <span className="italic text-slate-600">No notes.</span>}
                </div>
              ) : (
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  rows={3}
                  placeholder="Document existing damage, special notes…"
                  className="w-full resize-none rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white placeholder-slate-600 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
                />
              )}
            </section>

            {/* ── Condition Photos ──────────────────────────────────────── */}
            <section>
              <div className="mb-3 flex items-center justify-between">
                <SectionLabel>Condition Photos</SectionLabel>
                <div>
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
                  <button
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-40"
                  >
                    {uploading ? <Loader size={11} className="animate-spin" /> : <Upload size={11} />}
                    {uploading ? 'Uploading…' : 'Add Photo'}
                  </button>
                </div>
              </div>
              {photos.length === 0 ? (
                <p className="text-xs italic text-slate-600">No condition photos yet.</p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {photos.map(p => (
                    <div key={p.id} className="aspect-square overflow-hidden rounded-xl border border-white/10">
                      <img src={p.src} alt="" className="h-full w-full object-cover" loading="lazy" />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Footer */}
        {!isLoading && (
          <div className="shrink-0 border-t border-white/10 bg-dark-surface px-6 pb-5 pt-4">
            {!hasReport && (
              <div className="flex gap-2">
                <button onClick={onClose} className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 transition-colors">
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={submitting}
                  className="flex-1 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-40"
                >
                  {submitting ? 'Saving…' : 'Submit Report'}
                </button>
              </div>
            )}
            {hasReport && !isEditing && (
              <div className="flex gap-2">
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-red-500/20 bg-red-500/5 px-4 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-40"
                >
                  {deleting ? <Loader size={13} className="animate-spin" /> : <Trash2 size={13} />}
                  {deleting ? 'Deleting…' : 'Delete'}
                </button>
                <button
                  onClick={enterEdit}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20"
                >
                  <Pencil size={13} />
                  Edit Report
                </button>
              </div>
            )}
            {hasReport && isEditing && (
              <div className="flex gap-2">
                <button onClick={cancelEdit} disabled={submitting} className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 transition-colors disabled:opacity-40">
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={submitting}
                  className="flex-1 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-40"
                >
                  {submitting ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

function SectionLabel({ children }) {
  return <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">{children}</p>
}
