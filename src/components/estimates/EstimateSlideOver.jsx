import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X, Plus } from 'lucide-react'
import { CAR_TYPES } from '../../data/estimateData'

function toggle(arr, id) {
  return arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id]
}

const EMPTY_FORM = {
  client_id: '',
  client:    '',
  carType:   'sedan',
  services:  [],
  addons:    [],
}

export default function EstimateSlideOver({ open, onClose, onSave, clients = [], services = [], addons = [] }) {
  const [form,        setForm]        = useState(EMPTY_FORM)
  const [customItems, setCustomItems] = useState([])

  useEffect(() => {
    if (open) {
      setForm(EMPTY_FORM)
      setCustomItems([])
    }
  }, [open])

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  const enabledServices = services.filter(s => s.enabled)
  const enabledAddons   = addons.filter(a => a.enabled)

  const serviceTotal      = form.services.reduce((sum, id) => sum + (enabledServices.find(s => s.id === id)?.price ?? 0), 0)
  const carSurcharge      = CAR_TYPES.find(c => c.id === form.carType)?.surcharge ?? 0
  const addonTotal        = form.addons.reduce((sum, id) => sum + (enabledAddons.find(a => a.id === id)?.price ?? 0), 0)
  const customItemsTotal  = customItems.reduce((sum, i) => sum + (Number(i.price) || 0), 0)
  const total             = serviceTotal + carSurcharge + addonTotal + customItemsTotal

  const addCustomItem    = () => setCustomItems(prev => [...prev, { _id: Date.now(), name: '', price: '' }])
  const removeCustomItem = (_id) => setCustomItems(prev => prev.filter(i => i._id !== _id))
  const updateCustomItem = (_id, field, value) =>
    setCustomItems(prev => prev.map(i => i._id === _id ? { ...i, [field]: value } : i))

  const canSave    = form.client_id.length > 0 && form.services.length > 0
  const handleSave = (status) => {
    const cleanItems = customItems
      .filter(i => i.name.trim())
      .map(({ _id, ...rest }) => ({ name: rest.name.trim(), price: Number(rest.price) || 0 }))
    onSave({ ...form, customItems: cleanItems, total, status })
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
            <h2 className="text-base font-semibold text-white">New Estimate</h2>
            <p className="mt-0.5 text-xs text-slate-500">Build a quote — total updates live.</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7">

          {/* Client */}
          <section>
            <SectionLabel>Client Info</SectionLabel>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Client Name</label>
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
          </section>

          {/* Car Type */}
          <section>
            <SectionLabel>Vehicle Size</SectionLabel>
            <div className="grid grid-cols-4 gap-2">
              {CAR_TYPES.map(({ id, label, surcharge }) => (
                <button
                  key={id}
                  onClick={() => set('carType', id)}
                  className={`rounded-xl border px-3 py-3 text-center transition-all ${
                    form.carType === id
                      ? 'border-blue-500/50 bg-blue-500/10 ring-1 ring-blue-500/30'
                      : 'border-white/10 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <p className={`text-sm font-semibold ${form.carType === id ? 'text-blue-300' : 'text-slate-300'}`}>{label}</p>
                  <p className={`mt-0.5 text-xs ${form.carType === id ? 'text-blue-400/70' : 'text-slate-500'}`}>
                    {surcharge > 0 ? `+$${surcharge}` : 'Base'}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* Services */}
          <section>
            <SectionLabel>Services</SectionLabel>
            <div className="space-y-2">
              {enabledServices.map(({ id, name, price }) => {
                const checked = form.services.includes(id)
                return (
                  <CheckCard
                    key={id}
                    checked={checked}
                    onChange={() => set('services', toggle(form.services, id))}
                    label={name}
                    price={`$${price}`}
                  />
                )
              })}
              {enabledServices.length === 0 && (
                <p className="text-xs text-slate-500">No services configured. Add some in Settings.</p>
              )}
            </div>
          </section>

          {/* Add-ons */}
          {enabledAddons.length > 0 && (
            <section>
              <SectionLabel>Add-ons</SectionLabel>
              <div className="space-y-2">
                {enabledAddons.map(({ id, name, price }) => {
                  const checked = form.addons.includes(id)
                  return (
                    <CheckCard
                      key={id}
                      checked={checked}
                      onChange={() => set('addons', toggle(form.addons, id))}
                      label={name}
                      price={`+$${price}`}
                    />
                  )
                })}
              </div>
            </section>
          )}

          {/* Custom Items */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <SectionLabel className="mb-0">Custom Items</SectionLabel>
              <button
                onClick={addCustomItem}
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
              >
                <Plus size={11} />
                Add Item
              </button>
            </div>

            {customItems.length === 0 ? (
              <p className="text-xs text-slate-600 italic">No custom items. Use "Add Item" for one-off charges.</p>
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
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-white/10 bg-dark-surface px-6 pt-4 pb-5">
          <div className="mb-4 space-y-1.5 text-sm">
            {serviceTotal > 0 && <PriceLine label="Services" value={`$${serviceTotal}`} />}
            {carSurcharge > 0 && <PriceLine label={`${CAR_TYPES.find(c => c.id === form.carType)?.label} size`} value={`+$${carSurcharge}`} />}
            {addonTotal > 0   && <PriceLine label="Add-ons"  value={`+$${addonTotal}`} />}
            {customItems.filter(i => i.name.trim()).map(i => (
              <PriceLine key={i._id} label={i.name.trim()} value={`+$${Number(i.price) || 0}`} />
            ))}
            {total === 0 && <p className="text-slate-600 text-xs">Select services to see pricing.</p>}
            {total > 0 && (
              <div className="flex justify-between border-t border-white/10 pt-2">
                <span className="font-semibold text-white">Total</span>
                <span className="text-lg font-bold text-blue-400">${total}</span>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => handleSave('draft')}
              disabled={!canSave}
              className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/10 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            >
              Save as Draft
            </button>
            <button
              onClick={() => handleSave('sent')}
              disabled={!canSave}
              className="flex-1 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Mark as Sent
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

function CheckCard({ checked, onChange, label, sub, price }) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-all ${
        checked
          ? 'border-blue-500/40 bg-blue-500/10 ring-1 ring-blue-500/20'
          : 'border-white/10 bg-white/5 hover:bg-white/10'
      }`}
    >
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 shrink-0 accent-blue-500 cursor-pointer" />
      <span className="flex-1 min-w-0">
        <span className={`block text-sm font-medium ${checked ? 'text-blue-300' : 'text-slate-300'}`}>{label}</span>
        {sub && <span className={`block text-xs mt-0.5 ${checked ? 'text-blue-400/60' : 'text-slate-500'}`}>{sub}</span>}
      </span>
      <span className={`text-sm font-semibold shrink-0 ${checked ? 'text-blue-400' : 'text-slate-400'}`}>{price}</span>
    </label>
  )
}

function PriceLine({ label, value }) {
  return (
    <div className="flex justify-between text-slate-400">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}
