import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X, Plus, Ban } from 'lucide-react'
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

function empInitials(name = '') {
  return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
}

export default function BookingSlideOver({ open, onClose, onSave, clients = [], services = [], employees = [], booking = null, blockedRanges = [] }) {
  const isEdit = booking != null

  const [form,               setForm]               = useState(EMPTY_FORM)
  const [selectedSvcIds,     setSelectedSvcIds]     = useState([])
  const [svcPrices,          setSvcPrices]          = useState({})   // id -> string price
  const [vehicleId,          setVehicleId]          = useState('')
  const [vehicleLabel,       setVehicleLabel]       = useState('')
  const [useManualVehicle,   setUseManualVehicle]   = useState(false)
  const [clientVehicles,     setClientVehicles]     = useState([])
  const [customItems,        setCustomItems]        = useState([])
  const [selectedEmpIds,     setSelectedEmpIds]     = useState([])
  const [empHours,           setEmpHours]           = useState({}) // empId → string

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
      setSelectedEmpIds(booking.assignedEmployeeIds ?? [])
      setEmpHours(booking.empHours ?? {})

      const vs = booking.vehicles_services
      if (vs?.length > 0) {
        const ids    = vs.map(v => v.service_id)
        const prices = {}
        vs.forEach(v => { prices[v.service_id] = String(v.price ?? '') })
        setSelectedSvcIds(ids)
        setSvcPrices(prices)
        const first = vs[0]
        if (first.vehicle_id) {
          setVehicleId(first.vehicle_id)
          setVehicleLabel(first.vehicle_label || '')
          setUseManualVehicle(false)
        } else {
          setVehicleId('')
          setVehicleLabel(first.vehicle_label || '')
          setUseManualVehicle(!!first.vehicle_label)
        }
      } else {
        const svcId      = booking.serviceId ?? booking.service ?? ''
        const customTotal = existingItems.reduce((s, i) => s + (i.price || 0), 0)
        setSelectedSvcIds(svcId ? [svcId] : [])
        setSvcPrices(svcId ? { [svcId]: String((booking.price ?? 0) - customTotal) } : {})
        setVehicleId('')
        setVehicleLabel('')
        setUseManualVehicle(false)
      }
    } else {
      setForm({ ...EMPTY_FORM, date: localToday() })
      setSelectedSvcIds([])
      setSvcPrices({})
      setVehicleId('')
      setVehicleLabel('')
      setUseManualVehicle(false)
      setCustomItems([])
      setSelectedEmpIds([])
      setEmpHours({})
    }
  }, [open, booking])

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  // ── Service multi-select ─────────────────────────────────────────────────────
  const toggleService = (id) => {
    if (selectedSvcIds.includes(id)) {
      setSelectedSvcIds(prev => prev.filter(s => s !== id))
    } else {
      const svc = services.find(s => s.id === id)
      setSvcPrices(prev => ({ ...prev, [id]: String(svc?.price ?? '') }))
      setSelectedSvcIds(prev => [...prev, id])
    }
  }

  // ── Custom item ops ──────────────────────────────────────────────────────────
  const addCustomItem    = () => setCustomItems(prev => [...prev, { _id: Date.now(), name: '', price: '' }])
  const removeCustomItem = (_id) => setCustomItems(prev => prev.filter(i => i._id !== _id))
  const updateCustomItem = (_id, field, value) =>
    setCustomItems(prev => prev.map(i => i._id === _id ? { ...i, [field]: value } : i))

  // ── Price totals ─────────────────────────────────────────────────────────────
  const serviceTotal     = selectedSvcIds.reduce((s, id) => s + (Number(svcPrices[id]) || 0), 0)
  const customItemsTotal = customItems.reduce((s, i) => s + (Number(i.price) || 0), 0)
  const totalPrice       = serviceTotal + customItemsTotal

  const selectedClient = clients.find(c => c.id === form.client_id)
  const clientAddress  = [selectedClient?.address, selectedClient?.city, selectedClient?.state, selectedClient?.zip]
    .filter(Boolean).join(', ')

  const isDateBlocked = (dateStr) =>
    !!dateStr && blockedRanges.some(r => dateStr >= r.date_start && dateStr <= r.date_end)

  const dateBlocked = isDateBlocked(form.date)
  const canSave = !!(form.client_id && form.date && form.time && selectedSvcIds.length > 0 && !dateBlocked)

  const handleSave = () => {
    const cleanItems = customItems
      .filter(i => i.name.trim())
      .map(({ _id, ...rest }) => ({ name: rest.name.trim(), price: Number(rest.price) || 0 }))

    const vehiclesServices = selectedSvcIds.map(id => ({
      vehicle_id:    vehicleId || null,
      vehicle_label: vehicleLabel.trim(),
      service_id:    id,
      price:         Number(svcPrices[id]) || 0,
    }))

    // Only include hours for currently-assigned employees that have a value
    const cleanEmpHours = {}
    for (const empId of selectedEmpIds) {
      const v = parseFloat(empHours[empId])
      if (!isNaN(v) && v > 0) cleanEmpHours[empId] = v
    }

    onSave({
      ...(isEdit ? { id: booking.id } : {}),
      ...form,
      serviceId:        selectedSvcIds[0] ?? '',
      vehiclesServices,
      price:            totalPrice,
      customItems:      cleanItems,
      employeeIds:      selectedEmpIds,
      empHours:         cleanEmpHours,
    })
    onClose()
  }

  if (!open) return null

  const statusOptions  = isEdit ? ['confirmed', 'pending', 'completed'] : ['confirmed', 'pending']
  const enabledServices = services.filter(s => s.enabled !== false)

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
                setVehicleId('')
                setVehicleLabel('')
                setUseManualVehicle(false)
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

          {/* Services — multi-select */}
          <section>
            <SectionLabel>Services</SectionLabel>
            {enabledServices.length === 0 ? (
              <p className="text-xs text-slate-500 italic">No services configured yet. Add them in Settings.</p>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {enabledServices.map(s => {
                  const on = selectedSvcIds.includes(s.id)
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => toggleService(s.id)}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-all ${
                        on
                          ? 'border-blue-500/50 bg-blue-500/10 ring-1 ring-blue-500/30'
                          : 'border-white/10 bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <span className={`text-sm font-medium truncate ${on ? 'text-white' : 'text-slate-400'}`}>
                        {s.name}
                      </span>
                      <span className={`shrink-0 ml-2 text-xs ${on ? 'text-blue-300' : 'text-slate-500'}`}>
                        ${s.price}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}

            {/* Editable prices for selected services */}
            {selectedSvcIds.length > 0 && (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-slate-500 mb-1">Adjust prices if needed:</p>
                {selectedSvcIds.map(id => {
                  const svc = services.find(s => s.id === id)
                  return (
                    <div key={id} className="flex items-center gap-2">
                      <span className="flex-1 text-sm text-slate-300 truncate">{svc?.name ?? id}</span>
                      <div className="relative w-24 shrink-0">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">$</span>
                        <input
                          type="number"
                          min="0"
                          value={svcPrices[id] ?? ''}
                          onChange={e => setSvcPrices(prev => ({ ...prev, [id]: e.target.value }))}
                          placeholder={String(svc?.price ?? 0)}
                          className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-6 pr-2 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* Vehicle (optional) */}
          <section>
            <SectionLabel>
              Vehicle <span className="normal-case font-normal text-slate-600">(optional)</span>
            </SectionLabel>
            {form.client_id && !useManualVehicle ? (
              <select
                value={vehicleId}
                onChange={e => {
                  if (e.target.value === '__manual__') {
                    setUseManualVehicle(true)
                    setVehicleId('')
                    setVehicleLabel('')
                  } else {
                    setVehicleId(e.target.value)
                    const v = clientVehicles.find(cv => cv.id === e.target.value)
                    setVehicleLabel(v ? [v.year, v.make, v.model].filter(Boolean).join(' ') : '')
                  }
                }}
                className="w-full rounded-lg border border-white/10 bg-[#0f1117] px-3 py-2 text-sm text-white outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
              >
                <option value="">No vehicle selected</option>
                {clientVehicles.map(v => (
                  <option key={v.id} value={v.id} className="bg-[#1a1d2e]">
                    {[v.year, v.make, v.model].filter(Boolean).join(' ')}{v.color ? ` · ${v.color}` : ''}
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
                  value={vehicleLabel}
                  onChange={e => setVehicleLabel(e.target.value)}
                  placeholder="e.g. 2022 Ford F-150"
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-600 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
                />
                {form.client_id && clientVehicles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => { setUseManualVehicle(false); setVehicleLabel(''); setVehicleId('') }}
                    className="text-xs text-slate-500 hover:text-blue-400 transition-colors"
                  >
                    ← Choose from saved vehicles
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Assigned Employees (optional) */}
          {employees.filter(e => e.active).length > 0 && (
            <section>
              <SectionLabel>
                Assigned Employees <span className="normal-case font-normal text-slate-600">(optional)</span>
              </SectionLabel>
              <div className="flex flex-wrap gap-2">
                {employees.filter(e => e.active).map(e => {
                  const on = selectedEmpIds.includes(e.id)
                  return (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setSelectedEmpIds(prev =>
                        prev.includes(e.id) ? prev.filter(id => id !== e.id) : [...prev, e.id]
                      )}
                      className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                        on
                          ? 'border-teal-500/50 bg-teal-500/10 text-teal-300 ring-1 ring-teal-500/30'
                          : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold shrink-0 ${
                        on ? 'bg-teal-500 text-white' : 'bg-white/10 text-slate-500'
                      }`}>
                        {empInitials(e.name)}
                      </span>
                      <span>{e.name.split(' ')[0]}</span>
                      {e.role && <span className={`${on ? 'text-teal-500' : 'text-slate-600'}`}>· {e.role}</span>}
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {/* Hours Worked (per assigned employee) */}
          {selectedEmpIds.length > 0 && (
            <section>
              <SectionLabel>
                Hours Worked <span className="normal-case font-normal text-slate-600">(optional)</span>
              </SectionLabel>
              <div className="space-y-2">
                {selectedEmpIds.map(empId => {
                  const emp = employees.find(e => e.id === empId)
                  if (!emp) return null
                  const hrs     = Number(empHours[empId]) || 0
                  const payCalc = emp.pay_type === 'hourly' && hrs > 0
                    ? `$${(hrs * (emp.pay_rate ?? 0)).toFixed(2)}`
                    : emp.pay_type === 'per_job' && totalPrice > 0
                    ? `$${(totalPrice * ((emp.pay_rate ?? 0) / 100)).toFixed(2)} (${emp.pay_rate}%)`
                    : null
                  return (
                    <div key={empId} className="flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-500/10 text-[10px] font-bold text-teal-400">
                        {empInitials(emp.name)}
                      </span>
                      <span className="flex-1 min-w-0 text-sm text-slate-300 truncate">{emp.name.split(' ')[0]}</span>
                      {emp.pay_type === 'hourly' ? (
                        <div className="relative w-28 shrink-0">
                          <input
                            type="number"
                            min="0"
                            step="0.25"
                            value={empHours[empId] ?? ''}
                            onChange={e => setEmpHours(prev => ({ ...prev, [empId]: e.target.value }))}
                            placeholder="0.0"
                            className="w-full rounded-lg border border-white/10 bg-white/5 py-1.5 pl-3 pr-9 text-sm text-white placeholder-slate-600 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">hrs</span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500 shrink-0">commission</span>
                      )}
                      {payCalc && (
                        <span className="text-xs font-medium text-teal-400 shrink-0 w-16 text-right">{payCalc}</span>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* Date */}
          <section>
            <SectionLabel>Date</SectionLabel>
            <input
              type="date"
              value={form.date}
              onChange={e => set('date', e.target.value)}
              className={`w-full rounded-lg border px-3 py-2 text-sm text-white outline-none [color-scheme:dark] ${
                dateBlocked
                  ? 'border-red-500/40 bg-red-500/5 focus:border-red-500/60'
                  : 'border-white/10 bg-white/5 focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30'
              }`}
            />
            {dateBlocked && (
              <div className="mt-2 flex items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2">
                <Ban size={13} className="shrink-0 text-red-400" />
                <p className="text-xs text-red-400">This date is blocked — time off / unavailable.</p>
              </div>
            )}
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
              {selectedSvcIds.filter(id => Number(svcPrices[id]) > 0).map(id => {
                const svc = services.find(s => s.id === id)
                return (
                  <div key={id} className="flex justify-between text-slate-400">
                    <span className="truncate pr-4">{svc?.name ?? id}</span>
                    <span className="shrink-0">${Number(svcPrices[id]) || 0}</span>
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

function SectionLabel({ children }) {
  return <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">{children}</p>
}
