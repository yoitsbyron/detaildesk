import { useState } from 'react'
import { Users, Search, Plus, Mail, Phone, Trash2, Camera, AlertTriangle, RefreshCw, Upload } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import ClientSlideOver from '../components/clients/ClientSlideOver'
import ClientDetail from '../components/clients/ClientDetail'
import CsvImportModal from '../components/clients/CsvImportModal'
import { colorToCss } from '../data/clientData'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { isCountLimitReached } from '../lib/planLimits'
import UpgradeModal from '../components/common/UpgradeModal'

// ─── Query function ───────────────────────────────────────────────────────────
async function fetchClientsPage(userId) {
  const [clientsRes, bookingsRes, photosRes] = await Promise.all([
    supabase.from('clients').select('*, vehicles(*)').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('bookings').select('id, client_id, status, price').eq('user_id', userId),
    supabase.from('job_photos').select('booking_id').eq('user_id', userId),
  ])
  if (clientsRes.error) throw new Error('Clients fetch failed')
  const bookings        = bookingsRes.data ?? []
  const photoBookingIds = new Set((photosRes.data ?? []).map(p => p.booking_id))
  const byClientId      = {}
  for (const b of bookings) {
    if (!b.client_id) continue
    if (!byClientId[b.client_id]) byClientId[b.client_id] = []
    byClientId[b.client_id].push(b)
  }
  return (clientsRes.data ?? []).map(c => {
    const jobs = byClientId[c.id] ?? []
    return { ...c, vehicles: c.vehicles ?? [], jobs, photoJobCount: jobs.filter(j => photoBookingIds.has(j.id)).length }
  })
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function initials(name) {
  return (name ?? '?').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
}

function formatDateShort(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function clientStats(client) {
  const jobs  = client.jobs ?? []
  const spent = jobs
    .filter(j => j.status === 'completed' || j.status === 'confirmed')
    .reduce((s, j) => s + (j.price || 0), 0)
  const lastDt = jobs.length > 0
    ? [...jobs].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))[0].date
    : null
  return { numJobs: jobs.length, spent, lastDt }
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-white/10 bg-dark-surface p-5 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-full bg-white/5" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-32 rounded-full bg-white/5" />
          <div className="h-3 w-20 rounded-full bg-white/5" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-40 rounded-full bg-white/5" />
        <div className="h-3 w-28 rounded-full bg-white/5" />
      </div>
      <div className="mt-4 border-t border-white/5 pt-3.5">
        <div className="h-3 w-36 rounded-full bg-white/5" />
      </div>
    </div>
  )
}

// ─── Client card ──────────────────────────────────────────────────────────────
function ClientCard({ client, onClick, onDelete }) {
  const { numJobs, spent, lastDt } = clientStats(client)
  const photoJobCount = client.photoJobCount ?? 0
  const visible = (client.vehicles ?? []).slice(0, 2)
  const extra   = (client.vehicles ?? []).length - 2

  return (
    <div
      onClick={onClick}
      className="group relative flex cursor-pointer flex-col rounded-2xl border border-white/10 bg-dark-surface p-5 transition-all hover:border-white/20 hover:bg-dark-hover hover:shadow-xl hover:shadow-black/20"
    >
      <button
        onClick={e => { e.stopPropagation(); onDelete(client.id) }}
        title="Delete client"
        className="invisible group-hover:visible absolute top-3 right-3 rounded-lg p-1.5 text-slate-600 hover:bg-red-500/10 hover:text-red-400 transition-colors"
      >
        <Trash2 size={14} />
      </button>

      {/* Header */}
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-bold text-white shadow-lg shadow-blue-500/20">
          {initials(client.name)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-white group-hover:text-blue-300 transition-colors">
            {client.name}
          </p>
          <p className="text-xs text-slate-500">
            {(client.vehicles ?? []).length} vehicle{(client.vehicles ?? []).length !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {/* Contact */}
      <div className="mt-3.5 space-y-1.5">
        {client.email && (
          <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
            <Mail size={11} className="shrink-0 text-slate-600" />
            <span className="truncate">{client.email}</span>
          </div>
        )}
        {client.phone && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Phone size={11} className="shrink-0 text-slate-600" />
            <span>{client.phone}</span>
          </div>
        )}
      </div>

      {/* Vehicles */}
      {visible.length > 0 && (
        <div className="mt-3.5 space-y-1">
          {visible.map(v => (
            <div key={v.id} className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/10"
                style={{ backgroundColor: colorToCss(v.color) }}
              />
              <span className="truncate text-xs text-slate-500">
                {v.year} {v.make} {v.model}
              </span>
            </div>
          ))}
          {extra > 0 && <p className="text-xs text-slate-600 pl-4">+{extra} more</p>}
        </div>
      )}

      {/* Footer stats */}
      <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3.5 text-xs">
        <span className="text-slate-500">
          {numJobs} job{numJobs !== 1 ? 's' : ''} · Last {formatDateShort(lastDt)}
        </span>
        <div className="flex items-center gap-2">
          {photoJobCount > 0 && (
            <span className="flex items-center gap-1 text-slate-500">
              <Camera size={11} />
              {photoJobCount}
            </span>
          )}
          <span className="font-semibold text-white">${spent}</span>
        </div>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function Clients() {
  const { user, plan } = useAuth()
  const queryClient = useQueryClient()

  const { data: clients = [], isLoading: loading, isError: fetchError, refetch } = useQuery({
    queryKey: ['clients-page', user?.id],
    queryFn:  () => fetchClientsPage(user.id),
    enabled:  !!user,
  })

  const [selectedId,    setSelectedId]    = useState(null)
  const [formOpen,      setFormOpen]      = useState(false)
  const [editingClient, setEditingClient] = useState(null)
  const [importOpen,    setImportOpen]    = useState(false)
  const [query,         setQuery]         = useState('')
  const [upgradeReason, setUpgradeReason] = useState(null)

  const openNewClientForm = () => {
    if (isCountLimitReached(plan, 'clients', clients.length)) {
      setUpgradeReason('clients')
    } else {
      setFormOpen(true)
    }
  }

  const setClients = (updater) => queryClient.setQueryData(
    ['clients-page', user.id],
    prev => (typeof updater === 'function' ? updater(prev ?? []) : updater),
  )

  const selected = clients.find(c => c.id === selectedId)
  const filtered = query.trim()
    ? clients.filter(c =>
        (c.name ?? '').toLowerCase().includes(query?.toLowerCase() ?? '') ||
        (c.email ?? '').toLowerCase().includes(query?.toLowerCase() ?? ''),
      )
    : clients

  const insertVehicle = async (clientId, vehicle) => {
    if (!vehicle) {
      console.log('[insertVehicle] no vehicle provided, skipping')
      return []
    }
    const payload = {
      client_id: clientId,
      make:      vehicle.make,
      model:     vehicle.model,
      year:      vehicle.year,
      color:     vehicle.color,
      license_plate: vehicle.license_plate,
    }
    console.log('[insertVehicle] payload:', JSON.stringify(payload, null, 2))
    const { data, error } = await supabase
      .from('vehicles')
      .insert(payload)
      .select()
    if (error) {
      console.error('[insertVehicle] insert FAILED')
      console.error('[insertVehicle] error.message:', error.message)
      console.error('[insertVehicle] error.code:', error.code)
      console.error('[insertVehicle] error.details:', error.details)
      console.error('[insertVehicle] error.hint:', error.hint)
      console.error('[insertVehicle] full error object:', JSON.stringify(error, null, 2))
    } else {
      console.log('[insertVehicle] insert SUCCESS, returned rows:', JSON.stringify(data, null, 2))
    }
    return data ?? []
  }

  const saveClient = async (data) => {
    console.log('[saveClient] called with:', JSON.stringify(data, null, 2))
    if (data.id) {
      // ── Update existing client ──────────────────────────────────────────────
      const { error } = await supabase
        .from('clients')
        .update({ name: data.name, email: data.email, phone: data.phone, notes: data.notes, address: data.address, city: data.city, state: data.state, zip: data.zip })
        .eq('id', data.id)
        .eq('user_id', user.id)
      if (error) { console.error('[Clients] update failed:', error); return }

      const newVehicles = await insertVehicle(data.id, data.vehicle)

      setClients(prev => prev.map(c =>
        c.id === data.id
          ? { ...c, name: data.name, email: data.email, phone: data.phone, notes: data.notes, vehicles: [...(c.vehicles ?? []), ...newVehicles] }
          : c
      ))
      setEditingClient(null)
    } else {
      // ── Insert new client ───────────────────────────────────────────────────
      const { data: newClient, error } = await supabase
        .from('clients')
        .insert({ user_id: user.id, name: data.name, email: data.email, phone: data.phone, notes: data.notes, address: data.address, city: data.city, state: data.state, zip: data.zip })
        .select()
        .single()
      if (error || !newClient) { console.error('[Clients] insert failed:', error); return }

      const vehicles = await insertVehicle(newClient.id, data.vehicle)
      setClients(prev => [{ ...newClient, vehicles, jobs: [] }, ...prev])
      queryClient.invalidateQueries({ queryKey: ['dashboard', user.id] })
    }
  }

  const deleteVehicle = async (clientId, vehicleId) => {
    setClients(prev => prev.map(c =>
      c.id === clientId
        ? { ...c, vehicles: (c.vehicles ?? []).filter(v => v.id !== vehicleId) }
        : c
    ))
    const { error } = await supabase.from('vehicles').delete().eq('id', vehicleId)
    if (error) console.error('[Clients] vehicle delete failed:', error)
  }

  const deleteClient = async (id) => {
    setClients(prev => prev.filter(c => c.id !== id))
    const { error } = await supabase.from('clients').delete().eq('id', id).eq('user_id', user.id)
    if (error) {
      console.error('[Clients] delete failed:', error)
      queryClient.invalidateQueries({ queryKey: ['clients-page', user.id] })
    }
    queryClient.invalidateQueries({ queryKey: ['dashboard', user.id] })
  }

  if (selected) {
    return (
      <>
        <ClientDetail
          client={selected}
          onBack={() => setSelectedId(null)}
          onEdit={() => setEditingClient(selected)}
          onDeleteVehicle={(vehicleId) => deleteVehicle(selected.id, vehicleId)}
        />
        <ClientSlideOver
          open={editingClient?.id === selected.id}
          onClose={() => setEditingClient(null)}
          onSave={saveClient}
          client={editingClient}
        />
      </>
    )
  }

  return (
    <>
      <div className="space-y-5">
        {fetchError && (
          <FetchError onRetry={refetch} />
        )}
        {/* Toolbar */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search by name or email…"
              className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
            />
          </div>
          <button
            onClick={() => setImportOpen(true)}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
          >
            <Upload size={14} />
            <span className="hidden sm:inline">Import</span>
          </button>
          <button
            onClick={openNewClientForm}
            className="flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20"
          >
            <Plus size={15} />
            <span className="hidden sm:inline">Add Client</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map(c => (
              <ClientCard key={c.id} client={c} onClick={() => setSelectedId(c.id)} onDelete={deleteClient} />
            ))}
          </div>
        ) : fetchError ? null : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-dark-surface py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
              <Users size={24} className="text-slate-500" />
            </div>
            <p className="mt-4 text-sm font-medium text-slate-300">
              {query ? 'No clients match your search.' : 'No clients yet.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {query ? 'Try a different search term.' : 'Add your first client to get started.'}
            </p>
            {!query && (
              <button
                onClick={openNewClientForm}
                className="mt-5 flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20"
              >
                <Plus size={14} />
                Add your first client
              </button>
            )}
          </div>
        )}
      </div>

      <ClientSlideOver open={formOpen} onClose={() => setFormOpen(false)} onSave={saveClient} />
      <UpgradeModal reason={upgradeReason} onClose={() => setUpgradeReason(null)} />
      <CsvImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        userId={user?.id}
        onImportComplete={() => {
          queryClient.invalidateQueries({ queryKey: ['clients-page', user.id] })
          queryClient.invalidateQueries({ queryKey: ['dashboard', user.id] })
        }}
      />
    </>
  )
}

function FetchError({ onRetry }) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-red-500/20 bg-red-500/5 px-5 py-4">
      <div className="flex items-center gap-3">
        <AlertTriangle size={15} className="shrink-0 text-red-400" />
        <p className="text-sm text-red-300">Something went wrong loading your clients.</p>
      </div>
      <button
        onClick={onRetry}
        className="flex shrink-0 items-center gap-1.5 ml-4 text-xs font-medium text-red-400 hover:text-red-300 transition-colors"
      >
        <RefreshCw size={12} />
        Try again
      </button>
    </div>
  )
}
