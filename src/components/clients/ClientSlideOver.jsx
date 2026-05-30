import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

const inputCls =
  'w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30'

const EMPTY_FORM = {
  name:    '',
  email:   '',
  phone:   '',
  notes:   '',
  address: '',
  city:    '',
  state:   '',
  zip:     '',
  vehicle: { make: '', model: '', year: '', color: '', license_plate: '' },
}

// onSave receives: { id?, name, email, phone, notes, vehicle: { make, model, year, color, license_plate } | null }
// id is present only in edit mode; Clients.jsx uses its presence to decide insert vs update.
export default function ClientSlideOver({ open, onClose, onSave, client = null }) {
  const isEdit = client !== null
  const [form, setForm] = useState(EMPTY_FORM)

  useEffect(() => {
    if (!open) return
    if (isEdit) {
      setForm({
        name:    client.name    ?? '',
        email:   client.email   ?? '',
        phone:   client.phone   ?? '',
        notes:   client.notes   ?? '',
        address: client.address ?? '',
        city:    client.city    ?? '',
        state:   client.state   ?? '',
        zip:     client.zip     ?? '',
        vehicle: { make: '', model: '', year: '', color: '', license_plate: '' },
      })
    } else {
      setForm(EMPTY_FORM)
    }
  }, [open, client])

  const set    = (key, val) => setForm(f => ({ ...f, [key]: val }))
  const setVeh = (key, val) => setForm(f => ({ ...f, vehicle: { ...f.vehicle, [key]: val } }))

  const canSave    = form.name.trim().length > 0
  const hasVehicle = form.vehicle.make.trim().length > 0

  const handleSave = () => {
    onSave({
      ...(isEdit ? { id: client.id } : {}),
      name:    form.name.trim(),
      email:   form.email,
      phone:   form.phone,
      notes:   form.notes,
      address: form.address,
      city:    form.city,
      state:   form.state,
      zip:     form.zip,
      vehicle: hasVehicle
        ? {
            make:  form.vehicle.make,
            model: form.vehicle.model,
            year:  Number(form.vehicle.year) || null,
            color: form.vehicle.color,
            license_plate: form.vehicle.license_plate,
          }
        : null,
    })
    onClose()
  }

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className="relative flex h-full w-full md:w-[500px] flex-col bg-dark-surface border-l border-white/10 shadow-2xl animate-slide-in-right">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 px-6 py-5 shrink-0">
          <div>
            <h2 className="text-base font-semibold text-white">
              {isEdit ? 'Edit Client' : 'Add Client'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEdit ? 'Update contact details or add a vehicle.' : 'Add a new client to your CRM.'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <section>
            <SectionLabel>Contact Info</SectionLabel>
            <div className="space-y-3">
              <Field label="Full Name" required>
                <input type="text" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Marcus Webb" className={inputCls} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Email">
                  <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="email@example.com" className={inputCls} />
                </Field>
                <Field label="Phone">
                  <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="(555) 000-0000" className={inputCls} />
                </Field>
              </div>
              <Field label="Notes">
                <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} placeholder="Any notes about this client…" className={`${inputCls} resize-none`} />
              </Field>
            </div>
          </section>

          <section>
            <SectionLabel>Address <span className="normal-case font-normal text-slate-600">(optional)</span></SectionLabel>
            <div className="space-y-3">
              <Field label="Street">
                <input type="text" value={form.address} onChange={e => set('address', e.target.value)} placeholder="123 Main St" className={inputCls} />
              </Field>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1">
                  <Field label="City">
                    <input type="text" value={form.city} onChange={e => set('city', e.target.value)} placeholder="Austin" className={inputCls} />
                  </Field>
                </div>
                <Field label="State">
                  <input type="text" value={form.state} onChange={e => set('state', e.target.value)} placeholder="TX" maxLength={2} className={`${inputCls} uppercase`} />
                </Field>
                <Field label="ZIP">
                  <input type="text" value={form.zip} onChange={e => set('zip', e.target.value)} placeholder="78701" className={inputCls} />
                </Field>
              </div>
            </div>
          </section>

          <section>
            <SectionLabel>
              {isEdit ? 'Add a Vehicle' : 'Vehicle'}{' '}
              <span className="normal-case font-normal text-slate-600">(optional)</span>
            </SectionLabel>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Make">
                  <input type="text" value={form.vehicle.make} onChange={e => setVeh('make', e.target.value)} placeholder="e.g. Toyota" className={inputCls} />
                </Field>
                <Field label="Model">
                  <input type="text" value={form.vehicle.model} onChange={e => setVeh('model', e.target.value)} placeholder="e.g. Camry" className={inputCls} />
                </Field>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Year">
                  <input type="number" value={form.vehicle.year} onChange={e => setVeh('year', e.target.value)} placeholder="2024" min="1980" max="2030" className={inputCls} />
                </Field>
                <Field label="Color">
                  <input type="text" value={form.vehicle.color} onChange={e => setVeh('color', e.target.value)} placeholder="Silver" className={inputCls} />
                </Field>
                <Field label="Plate">
                  <input type="text" value={form.vehicle.license_plate} onChange={e => setVeh('license_plate', e.target.value)} placeholder="ABC-1234" className={`${inputCls} uppercase`} />
                </Field>
              </div>
              {!hasVehicle && (
                <p className="text-xs text-slate-600 italic">Fill in Make to add a vehicle record.</p>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-white/10 bg-dark-surface px-6 pt-4 pb-5">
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
              {isEdit ? 'Save Changes' : 'Add Client'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function SectionLabel({ children }) {
  return <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">{children}</p>
}
function Field({ label, required, children }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-400">
        {label}{required && <span className="ml-0.5 text-blue-400">*</span>}
      </label>
      {children}
    </div>
  )
}
