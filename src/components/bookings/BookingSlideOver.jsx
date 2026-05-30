import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X, Plus, Car } from 'lucide-react'
import { AddressLink } from '../common/AddressLink'
import { TIME_SLOTS } from '../../data/bookingData'
import { supabase } from '../../lib/supabase'

function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const EMPTY_FORM = {
  client_id: '',
  client:    '',
  date:      localToday(),
  time:      '',
  notes:     '',
  status:    'confirmed',
}

const STATUS_COLORS = {
  confirmed: { on: 'border-blue-500/40 bg-blue-500/10 text-blue-300 ring-1 ring-blue-500/20',    off: 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10' },
  pending:   { on: 'border-amber-500/40 bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/20', off: 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10' },
  completed: { on: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/20', off: 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10' },
}

function emptyEntry() {
  return { _id: Date.now() + Math.random(), vehicle_id: '', vehicle_label: '', serviceId: '', price: '', useManual: false }
}

export default function BookingSlideOver({ open, onClose, onSave, clients = [], services = [], booking = null }) {
  const isEdit = booking != null
  const [form,          setForm]          = useState(EMPTY_FORM)
  const [vehicleEntries, setVehicleEntries] = useState([emptyEntry()])
  const [clientVehicles, setClientVehicles] = useState([])
  const [customItems,   setCustomItems]   = useState([])

  // Fetch client vehicles when client changes
  useEffect(() => {
    const id = form.client_id
    if (!id) { setClientVehicles([]); return }
    supabase
      .from('vehicles')
      .select('id, year, make, model, color')
      .eq('client_id', id)
      .order('year', { ascending: false })
      .then(({ data }) => setClientVehicles(data ?? []))
  }, [form.client_id])

  useEffect(() => {
    if (!open) return
    if (isEdit) {
      const existingItems = (booking.custom_items ?? []).map(i => ({ ...i, _id: Date.now() + Math.random() }))
      setForm({
        client_id: booking.client_id ?? '',
        client:    booking.client    ?? '',
        date:      booking.date      ?? localToday(),
        time:      booking.time      ?? '',
        notes:     booking.notes     ?? '',
        status:    booking.status    ?? 'confirmed',
      })
      setCustomItems(existingItems)

      // Load vehicles_services if present, else build a single entry from old fields
      const vs = booking.vehicles_services
      if (vs?.length > 0) {
        setVehicleEntries(vs.map(v => ({
          _id:           Date.now() + Math.random(),
          vehicle_id:    v.vehicle_id ?? '',
          vehicle_label: v.vehicle_label ?? '',
          serviceId:     v.service_id ?? '',
          price:         String(v.price ?? ''),
          useManual:     !v.vehicle_id,
        })))
      } else {
        const customTotal = existingItems.reduce((s, i) => s + (i.price || 0), 0)
        setVehicleEntries([{
          _id:           Date.now(),
          vehicle_id:    '',
          vehicle_label: '',
          serviceId:     booking.serviceId ?? booking.service ?? '',
          price:         String((booking.price ?? 0) - customTotal),
          useManual:     false,
        }])
      }
    } else {
      setForm({ ...EMPTY_FORM, date: localToday() })
      setVehicleEntries([emptyEntry()])
      setCustomItems([])
    }
  }, [open, booking])

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  // ── Vehicle entry ops ────────────────────────────────────────────────────────
  const addEntry = () => setVehicleEntries(prev => [...prev, emptyEntry()])

  const removeEntry = (_id) => setVehicleEntries(prev => prev.filter(e => e._id !== _id))

  const updateEntry = (_id, patch) =>
    setVehicleEntries(prev => prev.map(e => e._id === _id ? { ...e, ...patch } : e))

  const onVehicleSelect = (_id, vehicleIdVal) => {
    if (vehicleIdVal === '__manual__') {
      updateEntry(_id, { vehicle_id: '', vehicle_label: '', useManual: true })
    } else {
      const v = clientVehicles.find(cv => cv.id === vehicleIdVal)
      const label = v ? [v.year, v.make, v.model].filter(Boolean).join(' ') : ''
      updateEntry(_id, { vehicle_id: vehicleIdVal, vehicle_label: label, useManual: false })
    }
  }

  const onServiceSelect = (_id, serviceId) => {
    const svc = services.find(s => s.id === serviceId)
    updateEntry(_id, { serviceId, price: svc ? String(svc.price) : '' })
  }

  // ── Custom item ops ──────────────────────────────────────────────────────────
  const addCustomItem    = () => setCustomItems(prev => [...prev, { _id: Date.now(), name: '', price: '' }])
  const removeCustomItem = (_id) => setCustomItems(prev => prev.filter(i => i._id !== _id))
  const updateCustomItem = (_id, field, value) =>
    setCustomItems(prev => prev.map(i => i._id === _id ? { ...i, [field]: value } : i))

  // ── Price totals ─────────────────────────────────────────────────────────────
  const vehiclesTotal    = vehicleEntries.reduce((s, e) => s + (Number(e.price) || 0), 0)
  const customItemsTotal = customItems.reduce((s, i) => s + (Number(i.price) || 0), 0)
  const totalPrice       = vehiclesTotal + customItemsTotal

  const selectedClient = clients.find(c => c.id === form.client_id)
  const clientAddress  = [selectedClient?.address, selectedClient?.city, selectedClient?.state, selectedClient?.zip]
    .filter(Boolean).join(', ')

  const canSave = !!(form.client_id && form.date && form.time &&
    vehicleEntries.length > 0 && vehicleEntries.every(e => e.serviceId))

  const handleSave = () => {
    const cleanItems = customItems
      .filter(i => i.name.trim())
      .map(({ _id, ...rest }) => ({ name: rest.name.trim(), price: Number(rest.price) || 0 }))

    const vehiclesServices = vehicleEntries.map(e => ({
      vehicle_id:    e.vehicle_id || null,
      vehicle_label: e.vehicle_label.trim(),
      service_id:    e.serviceId,
      price:         Number(e.price) || 0,
    }))

    onSave({
      ...(isEdit ? { id: booking.id } : {}),
      ...form,
      serviceId:        vehicleEntries[0]?.serviceId ?? '',
      vehiclesServices,
      price:            totalPrice,
      customItems:      cleanItems,
    })
    onClose()
  }

  if (!open) return null

  const statusOptions = isEdit ? ['confirmed', 'pending', 'completed'] : ['confirmed', 'pending']

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="relative flex h-full w-full md:w-[520px] flex-col bg-dark-surface border-l border-white/10 shadow-2xl animate-slide-in-right">

        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 px-6 py-5 shrink-0">
          <div>
            <h2 className="text-base font-semibold text-white">{isEdit ? 'Edit Booking' : 'New Booking'}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEdit ? 'Update the details for this booking.' : 'Schedule a job for a client.'}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

          {/* Client */}
          <section>
            <SectionLabel>Client</SectionLabel>
            <select
              value={form.client_id}
              onChange={e => {
                const picked = clients.find(c => c.id === e.target.value)
                setForm(f => ({ ...f, client_id: e.target.value, client: picked?.name ?? '' }))
              }}
              className="w-full rounded-lg border border-white/10 bg-[#0f1117] px-3 py-2 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
            >
              <option value="" disabled className="text-slate-500">Select a client…</option>
              {clients.map(c => (
                <option key={c.id} value={c.id} className="bg-[#1a1d2e]">{c.name}</option>
              ))}
            </select>
            {clientAddress && (
              <AddressLink
                address={clientAddress}
                iconSize={11}
                className="mt-1.5 text-xs text-slate-500"
              />
            )}
          </section>

          {/* Vehicles & Services */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <SectionLabel>Vehicles &amp; Services</SectionLabel>
              <button
                onClick={addEntry}
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
              >
                <Plus size={11} />
                Add Vehicle
              </button>
            </div>

            <div className="space-y-3">
              {vehicleEntries.map((entry, idx) => (
                <VehicleRow
                  key={entry._id}
                  entry={entry}
                  index={idx}
                  clientVehicles={clientVehicles}
                  hasClient={!!form.client_id}
                  services={services}
                  canRemove={vehicleEntries.length > 1}
                  onVehicleSelect={onVehicleSelect}
                  onManualLabel={(_id, val) => updateEntry(_id, { vehicle_label: val })}
                  onSwitchToDropdown={(_id) => updateEntry(_id, { useManual: false, vehicle_id: '', vehicle_label: '' })}
                  onServiceSelect={onServiceSelect}
                  onPriceChange={(_id, val) => updateEntry(_id, { price: val })}
                  onRemove={removeEntry}
                />
              ))}
            </div>
          </section>

          {/* Date */}
          <section>
            <SectionLabel>Date</SectionLabel>
            <input
              type="date"
              value={form.date}
              onChange={e => set('date', e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 [color-scheme:dark]"
            />
          </section>

          {/* Time */}
          <section>
            <SectionLabel>Start Time</SectionLabel>
            <div className="grid grid-cols-4 gap-1.5">
              {TIME_SLOTS.map(({ value, label }) => (
                <button
                  key={value}
                  onClick={() => set('time', value)}
                  className={`rounded-lg border py-2 text-xs font-medium transition-all ${
                    form.time === value
                      ? 'border-blue-500/50 bg-blue-500/10 text-blue-300 ring-1 ring-blue-500/30'
                      : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {/* Notes */}
          <section>
            <SectionLabel>Notes <span className="normal-case font-normal text-slate-600">(optional)</span></SectionLabel>
            <textarea
              value={form.notes}
              onChange={e => set('notes', e.target.value)}
              rows={3}
              placeholder="Parking info, special instructions…"
              className="w-full resize-none rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
            />
          </section>

          {/* Custom Items */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <SectionLabel>Additional Charges</SectionLabel>
              <button
                onClick={addCustomItem}
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
              >
                <Plus size={11} />
                Add Item
              </button>
            </div>
            {customItems.length === 0 ? (
              <p className="text-xs text-slate-600 italic">One-off charges like paint correction or odor removal.</p>
            ) : (
              <div className="space-y-2">
                {customItems.map(item => (
                  <div key={item._id} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.name}
                      onChange={e => updateCustomItem(item._id, 'name', e.target.value)}
                      placeholder="Item name"
                      className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-600 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
                    />
                    <div className="relative w-24 shrink-0">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">$</span>
                      <input
                        type="number"
                        min="0"
                        value={item.price}
                        onChange={e => updateCustomItem(item._id, 'price', e.target.value)}
                        placeholder="0"
                        className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-6 pr-2 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
                      />
                    </div>
                    <button
                      onClick={() => removeCustomItem(item._id)}
                      className="shrink-0 rounded-lg p-1.5 text-slate-600 hover:bg-red-500/10 hover:text-red-400 transition-colors"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Status */}
          <section>
            <SectionLabel>Status</SectionLabel>
            <div className="flex gap-2">
              {statusOptions.map(s => (
                <button
                  key={s}
                  onClick={() => set('status', s)}
                  className={`flex-1 rounded-lg border py-2.5 text-sm font-medium capitalize transition-all ${
                    form.status === s ? STATUS_COLORS[s].on : STATUS_COLORS[s].off
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-white/10 bg-dark-surface px-6 pt-4 pb-5">
          {totalPrice > 0 && (
            <div className="mb-4 space-y-1.5 text-sm">
              {vehicleEntries.filter(e => e.serviceId && Number(e.price) > 0).map(e => {
                const svcName = services.find(s => s.id === e.serviceId)?.name ?? e.serviceId
                const vehicleLabel = e.vehicle_label || (e.vehicle_id ? '' : 'Vehicle')
                return (
                  <div key={e._id} className="flex justify-between text-slate-400">
                    <span className="truncate pr-4">{[vehicleLabel, svcName].filter(Boolean).join(' — ')}</span>
                    <span className="shrink-0">${Number(e.price) || 0}</span>
                  </div>
                )
              })}
              {customItems.filter(i => i.name.trim()).map(i => (
                <div key={i._id} className="flex justify-between text-slate-400">
                  <span>{i.name.trim()}</span>
                  <span>+${Number(i.price) || 0}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-white/10 pt-2">
                <span className="font-semibold text-white">Total</span>
                <span className="text-lg font-bold text-blue-400">${totalPrice}</span>
              </div>
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!canSave}
              className="flex-1 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isEdit ? 'Save Changes' : 'Save Booking'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

// ── Vehicle row sub-component ─────────────────────────────────────────────────
function VehicleRow({ entry, index, clientVehicles, hasClient, services, canRemove,
  onVehicleSelect, onManualLabel, onSwitchToDropdown, onServiceSelect, onPriceChange, onRemove }) {

  const showDropdown = hasClient && !entry.useManual

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Car size={12} className="text-slate-500" />
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Vehicle {index + 1}
          </span>
        </div>
        {canRemove && (
          <button
            onClick={() => onRemove(entry._id)}
            className="rounded-lg p-1 text-slate-600 hover:bg-red-500/10 hover:text-red-400 transition-colors"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Vehicle selector */}
      {showDropdown ? (
        <select
          value={entry.vehicle_id || ''}
          onChange={e => onVehicleSelect(entry._id, e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-[#0f1117] px-3 py-2 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
        >
          <option value="" className="text-slate-500">Select vehicle…</option>
          {clientVehicles.map(v => (
            <option key={v.id} value={v.id} className="bg-[#1a1d2e]">
              {[v.year, v.make, v.model].filter(Boolean).join(' ')}
              {v.color ? ` · ${v.color}` : ''}
            </option>
          ))}
          <option value="__manual__" className="bg-[#1a1d2e] text-slate-400">
            {clientVehicles.length === 0 ? 'Enter vehicle manually…' : '+ Enter manually…'}
          </option>
        </select>
      ) : (
        <div className="space-y-1">
          <input
            type="text"
            value={entry.vehicle_label}
            onChange={e => onManualLabel(entry._id, e.target.value)}
            placeholder="e.g. 2022 Ford F-150 (optional)"
            className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-600 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
          />
          {hasClient && clientVehicles.length > 0 && (
            <button
              onClick={() => onSwitchToDropdown(entry._id)}
              className="text-xs text-slate-500 hover:text-blue-400 transition-colors"
            >
              ← Choose from saved vehicles
            </button>
          )}
        </div>
      )}

      {/* Service + Price row */}
      <div className="flex gap-2">
        <select
          value={entry.serviceId}
          onChange={e => onServiceSelect(entry._id, e.target.value)}
          className="flex-1 min-w-0 rounded-lg border border-white/10 bg-[#0f1117] px-3 py-2 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
        >
          <option value="" disabled className="text-slate-500">Service…</option>
          {services.filter(s => s.enabled).map(s => (
            <option key={s.id} value={s.id} className="bg-[#1a1d2e]">{s.name}</option>
          ))}
        </select>
        <div className="relative w-24 shrink-0">
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">$</span>
          <input
            type="number"
            min="0"
            value={entry.price}
            onChange={e => onPriceChange(entry._id, e.target.value)}
            placeholder="0"
            className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-6 pr-2 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
          />
        </div>
      </div>
    </div>
  )
}

function SectionLabel({ children }) {
  return <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">{children}</p>
}
