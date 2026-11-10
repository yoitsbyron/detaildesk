import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

const inputCls =
  'w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30'

const EMPTY_FORM = {
  name:     '',
  phone:    '',
  email:    '',
  role:     '',
  pay_type: 'hourly',
  pay_rate: '',
  active:   true,
}

export default function EmployeeSlideOver({ open, onClose, onSave, employee = null }) {
  const isEdit = employee !== null
  const [form, setForm] = useState(EMPTY_FORM)

  useEffect(() => {
    if (!open) return
    if (isEdit) {
      setForm({
        name:     employee.name     ?? '',
        phone:    employee.phone    ?? '',
        email:    employee.email    ?? '',
        role:     employee.role     ?? '',
        pay_type: employee.pay_type ?? 'hourly',
        pay_rate: employee.pay_rate != null ? String(employee.pay_rate) : '',
        active:   employee.active   ?? true,
      })
    } else {
      setForm(EMPTY_FORM)
    }
  }, [open, employee])

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  const canSave = form.name.trim().length > 0

  const handleSave = () => {
    onSave({
      ...(isEdit ? { id: employee.id } : {}),
      name:     form.name.trim(),
      phone:    form.phone.trim()  || null,
      email:    form.email.trim()  || null,
      role:     form.role.trim()   || null,
      pay_type: form.pay_type,
      pay_rate: parseFloat(form.pay_rate) || 0,
      active:   form.active,
    })
    onClose()
  }

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex h-full w-full md:w-[440px] flex-col bg-dark-surface border-l border-white/10 shadow-2xl animate-slide-in-right">

        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 px-6 py-5 shrink-0">
          <div>
            <h2 className="text-base font-semibold text-white">{isEdit ? 'Edit Employee' : 'Add Employee'}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEdit ? 'Update employee details.' : 'Add a team member to your account.'}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

          {/* Name */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Name <span className="text-red-400">*</span></label>
            <input
              type="text"
              value={form.name}
              onChange={e => set('name', e.target.value)}
              placeholder="Full name"
              autoFocus
              className={inputCls}
            />
          </div>

          {/* Role */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Role / Title <span className="text-slate-600">(optional)</span></label>
            <input
              type="text"
              value={form.role}
              onChange={e => set('role', e.target.value)}
              placeholder="e.g. Detailer, Lead Tech, Manager"
              className={inputCls}
            />
          </div>

          {/* Contact */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">Phone</label>
              <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="(555) 000-0000" className={inputCls} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">Email</label>
              <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="name@email.com" className={inputCls} />
            </div>
          </div>

          {/* Pay type */}
          <div>
            <label className="mb-2 block text-xs font-medium text-slate-400">Pay Type</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'hourly',  label: 'Hourly',   sub: 'paid per hour worked' },
                { value: 'per_job', label: 'Per Job',  sub: '% of the booking price' },
              ].map(({ value, label, sub }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => set('pay_type', value)}
                  className={`flex flex-col rounded-xl border px-4 py-3 text-left transition-all ${
                    form.pay_type === value
                      ? 'border-blue-500/50 bg-blue-500/10 ring-1 ring-blue-500/30'
                      : 'border-white/10 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <span className={`text-sm font-semibold ${form.pay_type === value ? 'text-white' : 'text-slate-400'}`}>{label}</span>
                  <span className="mt-0.5 text-[11px] text-slate-600">{sub}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Pay rate */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">
              {form.pay_type === 'hourly' ? 'Hourly Rate' : 'Commission Rate'}
            </label>
            <div className="relative">
              {form.pay_type === 'hourly' ? (
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">$</span>
              ) : (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">%</span>
              )}
              <input
                type="number"
                min="0"
                max={form.pay_type === 'per_job' ? 100 : undefined}
                step={form.pay_type === 'hourly' ? '0.50' : '1'}
                value={form.pay_rate}
                onChange={e => set('pay_rate', e.target.value)}
                placeholder={form.pay_type === 'hourly' ? '20.00' : '20'}
                className={`w-full rounded-lg border border-white/10 bg-white/5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500/60 focus:ring-1 focus:ring-blue-500/30 ${
                  form.pay_type === 'hourly' ? 'pl-7 pr-3' : 'pl-3 pr-7'
                }`}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-600">
              {form.pay_type === 'hourly'
                ? 'Amount paid per hour of work logged.'
                : 'Percentage of the booking price paid to this employee.'}
            </p>
          </div>

          {/* Active status */}
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3.5">
            <div>
              <p className="text-sm font-medium text-white">Active</p>
              <p className="text-xs text-slate-500">Inactive employees won't appear in booking assignment.</p>
            </div>
            <button
              type="button"
              onClick={() => set('active', !form.active)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                form.active ? 'bg-blue-500' : 'bg-white/10'
              }`}
            >
              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-lg transition duration-200 ease-in-out ${
                form.active ? 'translate-x-5' : 'translate-x-0'
              }`} />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-white/10 px-6 pt-4 pb-5">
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
              {isEdit ? 'Save Changes' : 'Add Employee'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
