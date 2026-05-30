import { useState, useEffect } from 'react'
import { ArrowLeft, Mail, Phone, Car, FileText, Pencil, Trash2, ImageIcon, Maximize2 } from 'lucide-react'
import { colorToCss } from '../../data/clientData'
import { useServices } from '../../contexts/ServicesContext'
import { resolveServiceName } from '../../lib/resolveService'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import PhotoLightbox from '../photos/PhotoLightbox'
import { AddressLink } from '../common/AddressLink'

function formatDate(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
function formatDateShort(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
function initials(name) {
  return (name ?? '?').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
}
function photoPublicUrl(path) {
  return supabase.storage.from('job-photos').getPublicUrl(path).data.publicUrl
}

export default function ClientDetail({ client, onBack, onEdit, onDeleteVehicle }) {
  const { user }     = useAuth()
  const { services } = useServices()

  const [fetchedJobs, setFetchedJobs] = useState(null) // null = loading, [] = empty
  const [photosByJob, setPhotosByJob] = useState({})
  const [lightbox,    setLightbox]    = useState(null) // { photos, index }

  useEffect(() => {
    if (!user || !client.id) return
    setFetchedJobs(null)
    setPhotosByJob({})

    // Fetch bookings for this client by client_id (authoritative)
    supabase
      .from('bookings')
      .select('id, service, date, price, notes, status')
      .eq('user_id', user.id)
      .eq('client_id', client.id)
      .order('date', { ascending: false })
      .then(({ data: bookingRows, error: bookingErr }) => {
        console.log('[ClientDetail] bookings fetch — data:', bookingRows, 'error:', bookingErr)
        if (bookingErr) { console.error('[ClientDetail] bookings fetch failed:', bookingErr); return }

        const rows = bookingRows ?? []
        setFetchedJobs(rows)

        const clientBookingIds = rows.map(b => b.id)
        console.log('[ClientDetail] clientBookingIds:', clientBookingIds)
        if (!clientBookingIds.length) return

        supabase
          .from('job_photos')
          .select('*, bookings(service, date)')
          .eq('user_id', user.id)
          .in('booking_id', clientBookingIds)
          .order('created_at')
          .then(({ data, error }) => {
            console.log('[ClientDetail] job_photos fetch — data:', data, 'error:', error)
            if (error) { console.error('[ClientDetail] photos fetch failed:', error); return }
            const map = {}
            for (const p of data ?? []) {
              if (!map[p.booking_id]) map[p.booking_id] = []
              map[p.booking_id].push({ ...p, src: photoPublicUrl(p.photo_url) })
            }
            console.log('[ClientDetail] photosByJob map:', map)
            setPhotosByJob(map)
          })
      })
  }, [client.id, user])

  // Use fetched jobs when available, fall back to client.jobs from props while loading
  const jobs    = (fetchedJobs ?? client.jobs ?? []).slice().sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const total   = jobs
    .filter(j => j.status === 'completed' || j.status === 'confirmed')
    .reduce((s, j) => s + (j.price || 0), 0)
  const numJobs = jobs.length
  const lastDt  = jobs.length > 0 ? jobs[0].date : null
  const totalPhotos = Object.values(photosByJob).reduce((n, arr) => n + arr.length, 0)

  return (
    <div className="space-y-6">
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-300 transition-colors"
      >
        <ArrowLeft size={15} />
        All Clients
      </button>

      {/* Hero card */}
      <div className="rounded-2xl border border-white/10 bg-dark-surface p-5 md:p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 md:h-16 md:w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-lg md:text-xl font-bold text-white shadow-xl shadow-blue-500/20">
            {initials(client.name)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-lg md:text-xl font-bold text-white truncate">{client.name}</h2>
              <button
                onClick={onEdit}
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
              >
                <Pencil size={12} />
                Edit
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
              {client.email && (
                <a
                  href={`mailto:${client.email}`}
                  className="flex items-center gap-1.5 text-xs md:text-sm text-slate-400 hover:text-blue-400 transition-colors truncate"
                >
                  <Mail size={12} className="shrink-0" />
                  <span className="truncate">{client.email}</span>
                </a>
              )}
              {client.phone && (
                <a
                  href={`tel:${client.phone}`}
                  className="flex items-center gap-1.5 text-xs md:text-sm text-slate-400 hover:text-blue-400 transition-colors"
                >
                  <Phone size={12} />
                  {client.phone}
                </a>
              )}
            </div>
            {(client.address || client.city) && (
              <AddressLink
                address={[client.address, client.city, client.state, client.zip].filter(Boolean).join(', ')}
                className="mt-1.5 text-xs text-slate-500"
              />
            )}
            {client.notes && (
              <p className="mt-2 text-xs md:text-sm text-slate-500 italic">{client.notes}</p>
            )}
          </div>
        </div>
        <div className="mt-4 flex gap-2 md:gap-3">
          <StatChip label="Total Jobs"   value={numJobs} />
          <StatChip label="Total Spent"  value={`$${total}`} accent />
          <StatChip label="Last Service" value={lastDt ? formatDateShort(lastDt) : '—'} />
        </div>
      </div>

      {/* Vehicles */}
      <section>
        <SectionHeading icon={Car}>
          Vehicles
          <span className="ml-1.5 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs font-medium text-slate-400">
            {(client.vehicles ?? []).length}
          </span>
        </SectionHeading>
        {(client.vehicles ?? []).length > 0 ? (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(client.vehicles ?? []).map(v => (
              <div key={v.id} className="group relative rounded-xl border border-white/10 bg-dark-surface p-4">
                <button
                  onClick={() => onDeleteVehicle(v.id)}
                  title="Delete vehicle"
                  className="invisible group-hover:visible absolute top-2.5 right-2.5 rounded-lg p-1 text-slate-600 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                >
                  <Trash2 size={13} />
                </button>
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-white/10"
                    style={{ backgroundColor: colorToCss(v.color) }}
                  />
                  <p className="text-sm font-semibold text-white truncate">
                    {v.year} {v.make} {v.model}
                  </p>
                </div>
                <div className="mt-2 space-y-0.5">
                  <p className="text-xs text-slate-500">{v.color}</p>
                  {v.license_plate && (
                    <p className="font-mono text-xs font-medium text-slate-400 tracking-wider">{v.license_plate}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500 italic">No vehicles on file.</p>
        )}
      </section>

      {/* Job History & Photos */}
      <section>
        <SectionHeading icon={FileText}>
          Job History &amp; Photos
          <span className="ml-1.5 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs font-medium text-slate-400">
            {numJobs}
          </span>
          {totalPhotos > 0 && (
            <span className="ml-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs font-medium text-slate-400 flex items-center gap-1">
              <ImageIcon size={10} />
              {totalPhotos}
            </span>
          )}
        </SectionHeading>

        {jobs.length > 0 ? (
          <div className="mt-3 space-y-3">
            {jobs.map(j => {
              const photos = photosByJob[j.id] ?? []
              const before = photos.filter(p => p.photo_type === 'before')
              const after  = photos.filter(p => p.photo_type === 'after')
              const hasPhotos = photos.length > 0

              return (
                <div key={j.id} className="rounded-2xl border border-white/10 bg-dark-surface overflow-hidden">
                  {/* Job summary row */}
                  <div className="flex items-center justify-between px-4 py-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {resolveServiceName(j.service ?? j.service_id, services)}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">{formatDate(j.date)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {hasPhotos && (
                        <span className="flex items-center gap-1 text-xs text-slate-600">
                          <ImageIcon size={10} />
                          {photos.length}
                        </span>
                      )}
                      <p className="text-sm font-semibold text-white">${j.price}</p>
                    </div>
                  </div>

                  {j.notes && (
                    <p className="px-4 pb-3 text-xs text-slate-500 italic -mt-1">{j.notes}</p>
                  )}

                  {/* Before / After photo rows */}
                  {hasPhotos && (
                    <div className="border-t border-white/5 grid grid-cols-2 gap-px bg-white/5">
                      {[
                        { label: 'Before', list: before, color: 'blue' },
                        { label: 'After',  list: after,  color: 'emerald' },
                      ].map(({ label, list, color }) => (
                        <div key={label} className="bg-dark-surface p-3">
                          <div className="mb-2 flex items-center gap-1.5">
                            <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              color === 'emerald'
                                ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                                : 'border-blue-500/20 bg-blue-500/10 text-blue-400'
                            }`}>
                              {label}
                            </span>
                            <span className="text-xs text-slate-600">{list.length}</span>
                          </div>

                          {list.length > 0 ? (
                            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                              {list.map(photo => {
                                const globalIdx = photos.findIndex(p => p.id === photo.id)
                                return (
                                  <button
                                    key={photo.id}
                                    onClick={() => setLightbox({ photos, index: globalIdx })}
                                    className="group relative shrink-0 h-16 w-16 overflow-hidden rounded-lg border border-white/10 bg-white/5"
                                  >
                                    <img
                                      src={photo.src}
                                      alt={`${label} photo`}
                                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                      loading="lazy"
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/30 transition-colors">
                                      <Maximize2 size={12} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                    </div>
                                  </button>
                                )
                              })}
                            </div>
                          ) : (
                            <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-white/5">
                              <span className="text-[10px] text-slate-700">None</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}

            {/* Total */}
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total</p>
              <p className="text-sm font-bold text-white">${total}</p>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500 italic">No jobs on record yet.</p>
        )}
      </section>

      {lightbox && (
        <PhotoLightbox
          photos={lightbox.photos}
          index={lightbox.index}
          onClose={() => setLightbox(null)}
          onNavigate={i => setLightbox(l => ({ ...l, index: i }))}
        />
      )}
    </div>
  )
}

function StatChip({ label, value, accent }) {
  return (
    <div className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 md:px-4 md:py-3 text-center">
      <p className={`text-base md:text-lg font-bold ${accent ? 'text-blue-400' : 'text-white'}`}>{value}</p>
      <p className="mt-0.5 text-[10px] md:text-xs text-slate-500">{label}</p>
    </div>
  )
}
function SectionHeading({ icon: Icon, children }) {
  return (
    <div className="flex items-center gap-2 text-sm font-semibold text-slate-300">
      <Icon size={14} className="text-slate-500" />
      {children}
    </div>
  )
}
