import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X, Camera, Upload, Trash2, Loader, Maximize2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import PhotoLightbox from '../photos/PhotoLightbox'

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function publicUrl(path) {
  return supabase.storage.from('job-photos').getPublicUrl(path).data.publicUrl
}

export default function JobPhotosModal({ booking, onClose, onPhotosChange }) {
  const { user }    = useAuth()
  const [photos,    setPhotos]    = useState([])
  const [fetching,  setFetching]  = useState(false)
  const [uploading, setUploading] = useState({ before: false, after: false })
  const [lightbox,  setLightbox]  = useState(null)
  const beforeRef = useRef(null)
  const afterRef  = useRef(null)

  useEffect(() => {
    if (!booking) { setPhotos([]); return }
    setFetching(true)
    supabase
      .from('job_photos')
      .select('id, photo_url, photo_type, caption, created_at')
      .eq('booking_id', booking.id)
      .order('created_at')
      .then(({ data, error }) => {
        if (error) console.error('[JobPhotosModal] fetch failed:', error)
        setPhotos((data ?? []).map(p => ({ ...p, src: publicUrl(p.photo_url) })))
        setFetching(false)
      })
  }, [booking?.id])

  const notifyParent = (updated) => onPhotosChange?.(booking.id, updated)

  const handleUpload = async (files, type) => {
    if (!files?.length) return
    setUploading(u => ({ ...u, [type]: true }))
    const added = []
    for (const file of Array.from(files)) {
      const ext  = file.name.split('.').pop().toLowerCase()
      const path = `${user.id}/${booking.id}/${type}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`
      const { error: storErr } = await supabase.storage.from('job-photos').upload(path, file)
      if (storErr) { console.error('[JobPhotosModal] storage upload failed:', storErr); continue }
      const { data: row, error: dbErr } = await supabase
        .from('job_photos')
        .insert({ booking_id: booking.id, user_id: user.id, photo_url: path, photo_type: type })
        .select()
        .single()
      if (dbErr) console.error('[JobPhotosModal] db insert failed:', dbErr)
      else added.push({ ...row, src: publicUrl(row.photo_url) })
    }
    setPhotos(prev => {
      const updated = [...prev, ...added]
      notifyParent(updated)
      return updated
    })
    setUploading(u => ({ ...u, [type]: false }))
  }

  const handleDelete = async (photo) => {
    if (lightbox !== null) setLightbox(null)
    setPhotos(prev => {
      const updated = prev.filter(p => p.id !== photo.id)
      notifyParent(updated)
      return updated
    })
    await Promise.all([
      supabase.storage.from('job-photos').remove([photo.photo_url]),
      supabase.from('job_photos').delete().eq('id', photo.id),
    ])
  }

  const saveCaption = async (photoId, caption) => {
    const trimmed = caption.trim() || null
    console.log('[JobPhotosModal] saveCaption — id:', photoId, 'caption:', trimmed)
    setPhotos(prev => prev.map(p => p.id === photoId ? { ...p, caption: trimmed } : p))
    const { error } = await supabase.from('job_photos').update({ caption: trimmed }).eq('id', photoId)
    if (error) console.error('[JobPhotosModal] caption save failed:', error)
    else console.log('[JobPhotosModal] caption saved OK')
  }

  if (!booking) return null

  const before = photos.filter(p => p.photo_type === 'before')
  const after  = photos.filter(p => p.photo_type === 'after')

  return createPortal(
    <>
      <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
        <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
        <div
          className="relative z-10 flex w-full flex-col overflow-hidden rounded-t-2xl md:w-[760px] md:rounded-2xl border border-white/10 bg-[#0c0e15] shadow-2xl"
          style={{ maxHeight: '92vh' }}
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between border-b border-white/5 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <Camera size={15} className="text-slate-400" />
              <div>
                <h2 className="text-sm font-semibold text-white">Job Photos</h2>
                <p className="text-xs text-slate-500">{booking.client}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-600 mr-1">{photos.length} photo{photos.length !== 1 ? 's' : ''}</span>
              <button onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-white/10 hover:text-white transition-colors">
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="overflow-y-auto p-5">
            {fetching ? (
              <div className="flex items-center justify-center py-16">
                <Loader size={20} className="animate-spin text-slate-500" />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <Column
                  title="Before"
                  type="before"
                  photos={before}
                  allPhotos={photos}
                  uploading={uploading.before}
                  inputRef={beforeRef}
                  onUpload={f => handleUpload(f, 'before')}
                  onDelete={handleDelete}
                  onOpenLightbox={setLightbox}
                  onSaveCaption={saveCaption}
                  accent="blue"
                />
                <Column
                  title="After"
                  type="after"
                  photos={after}
                  allPhotos={photos}
                  uploading={uploading.after}
                  inputRef={afterRef}
                  onUpload={f => handleUpload(f, 'after')}
                  onDelete={handleDelete}
                  onOpenLightbox={setLightbox}
                  onSaveCaption={saveCaption}
                  accent="emerald"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {lightbox !== null && (
        <PhotoLightbox
          photos={photos}
          index={lightbox}
          onClose={() => setLightbox(null)}
          onNavigate={setLightbox}
        />
      )}
    </>,
    document.body,
  )
}

function Column({ title, type, photos, allPhotos, uploading, inputRef, onUpload, onDelete, onOpenLightbox, onSaveCaption, accent }) {
  const badge = accent === 'emerald'
    ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
    : 'border-blue-500/20 bg-blue-500/10 text-blue-400'
  const btn = accent === 'emerald'
    ? 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10'
    : 'border-blue-500/30 text-blue-400 hover:bg-blue-500/10'

  return (
    <div className="flex flex-col gap-3">
      {/* Column header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge}`}>
            {title}
          </span>
          {photos.length > 0 && (
            <span className="text-xs text-slate-600">{photos.length}</span>
          )}
        </div>
        <button
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${btn}`}
        >
          {uploading ? <Loader size={10} className="animate-spin" /> : <Upload size={10} />}
          {uploading ? 'Uploading…' : 'Add'}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={e => { onUpload(e.target.files); e.target.value = '' }}
        />
      </div>

      {/* Photo grid */}
      {photos.length > 0 ? (
        <div className="grid grid-cols-2 gap-2">
          {photos.map(p => {
            const globalIdx = allPhotos.findIndex(a => a.id === p.id)
            return (
              <PhotoTile
                key={p.id}
                photo={p}
                globalIdx={globalIdx}
                title={title}
                badge={badge}
                onOpenLightbox={onOpenLightbox}
                onDelete={onDelete}
                onSaveCaption={onSaveCaption}
              />
            )
          })}
        </div>
      ) : (
        <button
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 py-8 text-slate-600 transition-colors hover:border-white/20 hover:text-slate-500 disabled:opacity-40 aspect-square"
        >
          <Upload size={18} />
          <span className="text-[11px] text-center px-2">Add {title.toLowerCase()} photos</span>
        </button>
      )}
    </div>
  )
}

function PhotoTile({ photo, globalIdx, title, badge, onOpenLightbox, onDelete, onSaveCaption }) {
  return (
    <div className="flex flex-col gap-1">
      {/* Square thumbnail */}
      <div className="group relative aspect-square overflow-hidden rounded-xl border border-white/10 bg-white/5">
        <img
          src={photo.src}
          alt={`${title} photo`}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />

        {/* Click to expand — rendered first so small buttons sit above it */}
        <button
          onClick={() => onOpenLightbox(globalIdx)}
          className="absolute inset-0"
          aria-label="View full size"
        />

        {/* Hover overlay + controls — rendered after so they appear on top */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors pointer-events-none" />
        <div className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => { e.stopPropagation(); onOpenLightbox(globalIdx) }}
            className="flex items-center justify-center rounded-lg bg-black/60 p-1.5 text-white hover:bg-black/80 transition-colors"
          >
            <Maximize2 size={10} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(photo) }}
            className="flex items-center justify-center rounded-lg bg-black/60 p-1.5 text-white hover:bg-red-500/80 transition-colors"
          >
            <Trash2 size={10} />
          </button>
        </div>
      </div>

      {/* Date below photo */}
      {photo.created_at && (
        <p className="text-[10px] text-slate-600 px-0.5">{fmtDate(photo.created_at)}</p>
      )}

      {/* Caption input */}
      <input
        type="text"
        defaultValue={photo.caption ?? ''}
        placeholder="Add caption…"
        onBlur={e => onSaveCaption(photo.id, e.target.value)}
        onKeyDown={e => e.key === 'Enter' && e.target.blur()}
        className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-white placeholder-slate-600 outline-none focus:border-white/20 transition-colors"
      />
    </div>
  )
}
