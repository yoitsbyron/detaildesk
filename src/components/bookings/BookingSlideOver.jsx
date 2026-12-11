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
  confirmed: { on: 'border-accent bg-accent-tint text-accent ring-1 ring-accent/30',    off: 'border-line bg-canvas text-ink-2 hover:bg-ink/5' },
  pending:   { on: 'border-amber-200 bg-amber-50 text-warn ring-1 ring-warn/30', off: 'border-line bg-canvas text-ink-2 hover:bg-ink/5' },
  completed: { on: 'border-green-200 bg-green-50 text-ok ring-1 ring-ok/30', off: 'border-line bg-canvas text-ink-2 hover:bg-ink/5' },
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
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="relative flex h-full w-full md:w-[520px] flex-col bg-surface border-l border-line shadow-2xl animate-slide-in-right">

        {/* Header */}
        <div className="flex items-start justify-between border-b border-line px-6 py-5 shrink-0">
          <div>
            <h2 className="text-base font-semibold text-ink">{isEdit ? 'Edit Booking' : 'New Booking'}</h2>
            <p className="mt-0.5 text-xs text-muted">
              {isEdit ? 'Update the details for this booking.' : 'Schedule a job for a client.'}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink transition-colors">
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
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent focus:ring-1 focus:ring-accent/30"
            >
              <option value="" disabled className="text-muted">Select a client…</option>
              {clients.map(c => (
                <option key={c.id} value={c.id} className="bg-surface">{c.name}</option>
              ))}
            </select>
            {clientAddress && (
              <AddressLink
                address={clientAddress}
                iconSize={11}
                className="mt-1.5 text-xs text-muted"
              />
            )}
          </section>

          {/* Services — multi-select */}
          <section>
            <SectionLabel>Services</SectionLabel>
            {enabledServices.length === 0 ? (
              <p className="text-xs text-muted italic">No services configured yet. Add them in Settings.</p>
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
                          ? 'border-accent bg-accent-tint ring-1 ring-accent/30'
                          : 'border-line bg-canvas hover:bg-ink/5'
                      }`}
                    >
                      <span className={`text-sm font-medium truncate ${on ? 'text-ink' : 'text-ink-2'}`}>
                        {s.name}
                      </span>
                      <span className={`shrink-0 ml-2 text-xs ${on ? 'text-accent' : 'text-muted'}`}>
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
                <p className="text-xs text-muted mb-1">Adjust prices if needed:</p>
                {selectedSvcIds.map(id => {
                  const svc = services.find(s => s.id === id)
                  return (
                    <div key={id} className="flex items-center gap-2">
                      <span className="flex-1 text-sm text-ink truncate">{svc?.name ?? id}</span>
                      <div className="relative w-24 shrink-0">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted">$</span>
                        <input
                          type="number"
                          min="0"
                          value={svcPrices[id] ?? ''}
                          onChange={e => setSvcPrices(prev => ({ ...prev, [id]: e.target.value }))}
                          placeholder={String(svc?.price ?? 0)}
                          className="w-full rounded-lg border border-line bg-surface py-2 pl-6 pr-2 text-sm text-ink outline-none focus:border-accent focus:ring-1 focus:ring-accent/30"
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
              Vehicle <span className="normal-case font-normal text-muted">(optional)</span>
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
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent focus:ring-1 focus:ring-accent/30"
              >
                <option value="">No vehicle selected</option>
                {clientVehicles.map(v => (
                  <option key={v.id} value={v.id} className="bg-surface">
                    {[v.year, v.make, v.model].filter(Boolean).join(' ')}{v.color ? ` · ${v.color}` : ''}
                  </option>
                ))}
                <option value="__manual__" className="bg-surface text-ink-2">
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
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder-muted outline-none focus:border-accent focus:ring-1 focus:ring-accent/30"
                />
                {form.client_id && clientVehicles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => { setUseManualVehicle(false); setVehicleLabel(''); setVehicleId('') }}
                    className="text-xs text-muted hover:text-accent transition-colors"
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
                Assigned Employees <span className="normal-case font-normal text-muted">(optional)</span>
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
                          ? 'border-accent bg-accent-tint text-accent ring-1 ring-accent/30'
                          : 'border-line bg-canvas text-ink-2 hover:bg-ink/5 hover:text-ink'
                      }`}
                    >
                      <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold shrink-0 ${
                        on ? 'bg-accent text-white' : 'bg-ink/5 text-muted'
                      }`}>
                        {empInitials(e.name)}
                      </span>
                      <span>{e.name.split(' ')[0]}</span>
                      {e.role && <span className={`${on ? 'text-accent' : 'text-muted'}`}>· {e.role}</span>}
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
                Hours Worked <span className="normal-case font-normal text-muted">(optional)</span>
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
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-tint text-xs font-bold text-accent">
                        {empInitials(emp.name)}
                      </span>
                      <span className="flex-1 min-w-0 text-sm text-ink truncate">{emp.name.split(' ')[0]}</span>
                      {emp.pay_type === 'hourly' ? (
                        <div className="relative w-28 shrink-0">
                          <input
                            type="number"
                            min="0"
                            step="0.25"
                            value={empHours[empId] ?? ''}
                            onChange={e => setEmpHours(prev => ({ ...prev, [empId]: e.target.value }))}
                            placeholder="0.0"
                            className="w-full rounded-lg border border-line bg-surface py-1.5 pl-3 pr-9 text-sm text-ink placeholder-muted outline-none focus:border-accent focus:ring-1 focus:ring-accent/30"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted">hrs</span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted shrink-0">commission</span>
                      )}
                      {payCalc && (
                        <span className="text-xs font-medium text-accent shrink-0 w-16 text-right">{payCalc}</span>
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
              className={`w-full rounded-lg border px-3 py-2 text-sm text-ink outline-none ${
                dateBlocked
                  ? 'border-red-200 bg-red-50 focus:border-red-200'
                  : 'border-line bg-surface focus:border-accent focus:ring-1 focus:ring-accent/30'
              }`}
            />
            {dateBlocked && (
              <div className="mt-2 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2">
                <Ban size={13} className="shrink-0 text-bad" />
                <p className="text-xs text-bad">This date is blocked — time off / unavailable.</p>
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
                      ? 'border-accent bg-accent-tint text-accent ring-1 ring-accent/30'
                      : 'border-line bg-canvas text-ink-2 hover:bg-ink/5 hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {/* Notes */}
          <section>
            <SectionLabel>Notes <span className="normal-case font-normal text-muted">(optional)</span></SectionLabel>
            <textarea
              value={form.notes}
              onChange={e => set('notes', e.target.value)}
              rows={3}
              placeholder="Parking info, special instructions…"
              className="w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder-muted outline-none focus:border-accent focus:ring-1 focus:ring-accent/30"
            />
          </section>

          {/* Custom Items */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <SectionLabel>Additional Charges</SectionLabel>
              <button
                onClick={addCustomItem}
                className="flex items-center gap-1 rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink-2 hover:bg-ink/5 hover:text-ink transition-colors"
              >
                <Plus size={11} />
                Add Item
              </button>
            </div>
            {customItems.length === 0 ? (
              <p className="text-xs text-muted italic">One-off charges like paint correction or odor removal.</p>
            ) : (
              <div className="space-y-2">
                {customItems.map(item => (
                  <div key={item._id} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.name}
                      onChange={e => updateCustomItem(item._id, 'name', e.target.value)}
                      placeholder="Item name"
                      className="flex-1 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink placeholder-muted outline-none focus:border-accent focus:ring-1 focus:ring-accent/30"
                    />
                    <div className="relative w-24 shrink-0">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted">$</span>
                      <input
                        type="number"
                        min="0"
                        value={item.price}
                        onChange={e => updateCustomItem(item._id, 'price', e.target.value)}
                        placeholder="0"
                        className="w-full rounded-lg border border-line bg-surface py-2 pl-6 pr-2 text-sm text-ink outline-none focus:border-accent focus:ring-1 focus:ring-accent/30"
                      />
                    </div>
                    <button
                      onClick={() => removeCustomItem(item._id)}
                      className="shrink-0 rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-bad transition-colors"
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
        <div className="shrink-0 border-t border-line bg-surface px-6 pt-4 pb-5">
          {totalPrice > 0 && (
            <div className="mb-4 space-y-1.5 text-sm">
              {selectedSvcIds.filter(id => Number(svcPrices[id]) > 0).map(id => {
                const svc = services.find(s => s.id === id)
                return (
                  <div key={id} className="flex justify-between text-ink-2">
                    <span className="truncate pr-4">{svc?.name ?? id}</span>
                    <span className="shrink-0">${Number(svcPrices[id]) || 0}</span>
                  </div>
                )
              })}
              {customItems.filter(i => i.name.trim()).map(i => (
                <div key={i._id} className="flex justify-between text-ink-2">
                  <span>{i.name.trim()}</span>
                  <span>+${Number(i.price) || 0}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-line pt-2">
                <span className="font-semibold text-ink">Total</span>
                <span className="text-lg font-bold text-accent">${totalPrice}</span>
              </div>
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="flex-1 rounded-lg border border-line bg-canvas py-2.5 text-sm font-medium text-ink hover:bg-ink/5 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!canSave}
              className="flex-1 rounded-lg bg-accent py-2.5 text-sm font-semibold text-white hover:bg-accent-hover transition-all disabled:cursor-not-allowed disabled:opacity-40"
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
  return <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">{children}</p>
}
