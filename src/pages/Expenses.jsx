import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Plus, Receipt, ChevronLeft, ChevronRight, Trash2, X, Upload, ExternalLink, AlertTriangle } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

const CATEGORIES = [
  'Chemicals & Products',
  'Equipment',
  'Vehicle / Fuel',
  'Marketing',
  'Software',
  'Insurance',
  'Other',
]

const CATEGORY_COLORS = {
  'Chemicals & Products': 'text-ink-2 bg-canvas',
  'Equipment':            'text-ink-2 bg-canvas',
  'Vehicle / Fuel':       'text-ink-2 bg-canvas',
  'Marketing':            'text-ink-2 bg-canvas',
  'Software':             'text-ink-2 bg-canvas',
  'Insurance':            'text-ink-2 bg-canvas',
  'Other':                'text-ink-2 bg-canvas',
}

function monthLabel(year, month) {
  return new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

function fmtDate(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// ─── Query function ───────────────────────────────────────────────────────────
async function fetchExpenses(userId, yearMonth) {
  const [y, m] = yearMonth.split('-').map(Number)
  const monthStart = `${yearMonth}-01`
  const nextY  = m === 12 ? y + 1 : y
  const nextM  = m === 12 ? 1 : m + 1
  const monthEnd = `${nextY}-${String(nextM).padStart(2, '0')}-01`
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('user_id', userId)
    .gte('date', monthStart)
    .lt('date', monthEnd)
    .order('date', { ascending: false })
  if (error) throw new Error('Expenses fetch failed')
  return data ?? []
}

// ─── Add Expense Slide-Over ───────────────────────────────────────────────────
const BLANK_FORM = { date: '', category: CATEGORIES[0], description: '', amount: '', receipt: null }

function ExpenseSlideOver({ open, onClose, userId, onSaved }) {
  const [form,       setForm]       = useState({ ...BLANK_FORM, date: new Date().toISOString().split('T')[0] })
  const [saving,     setSaving]     = useState(false)
  const [err,        setErr]        = useState('')
  const [dragging,   setDragging]   = useState(false)
  const fileRef = useRef(null)

  useEffect(() => {
    if (open) {
      setForm({ ...BLANK_FORM, date: new Date().toISOString().split('T')[0] })
      setErr('')
    }
  }, [open])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleFile = (file) => {
    if (!file) return
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      setErr('Receipt must be an image or PDF.')
      return
    }
    set('receipt', file)
    setErr('')
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    handleFile(e.dataTransfer.files[0])
  }

  const handleSave = async () => {
    if (!form.date)   { setErr('Date is required.'); return }
    if (!form.amount || isNaN(parseFloat(form.amount)) || parseFloat(form.amount) <= 0) {
      setErr('Enter a valid amount.'); return
    }
    setSaving(true)
    setErr('')

    let receipt_url = null
    if (form.receipt) {
      const ext  = form.receipt.name.split('.').pop()
      const path = `receipts/${userId}/${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage.from('job-photos').upload(path, form.receipt)
      if (upErr) { setErr('Receipt upload failed.'); setSaving(false); return }
      const { data: urlData } = supabase.storage.from('job-photos').getPublicUrl(path)
      receipt_url = urlData.publicUrl
    }

    const { data, error } = await supabase.from('expenses').insert({
      user_id:     userId,
      date:        form.date,
      category:    form.category,
      description: form.description || null,
      amount:      parseFloat(form.amount),
      receipt_url,
    }).select('*').single()

    setSaving(false)
    if (error) { setErr('Failed to save expense.'); return }
    onSaved(data)
    onClose()
  }

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={onClose} />

      {/* Panel */}
      <div className="relative ml-auto flex h-full w-full max-w-md flex-col bg-surface border-l border-line shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <div>
            <h2 className="text-lg font-semibold text-ink">Add Expense</h2>
            <p className="text-xs text-muted mt-0.5">Record a business expense</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Date */}
          <div>
            <label className="block text-xs font-medium text-ink-2 mb-1.5">Date</label>
            <input
              type="date"
              value={form.date}
              onChange={e => set('date', e.target.value)}
              className="w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-medium text-ink-2 mb-1.5">Category</label>
            <select
              value={form.category}
              onChange={e => set('category', e.target.value)}
              className="w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            >
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-ink-2 mb-1.5">Description <span className="text-muted">(optional)</span></label>
            <input
              type="text"
              value={form.description}
              onChange={e => set('description', e.target.value)}
              placeholder="e.g. Meguiar's compound, new buffer…"
              className="w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>

          {/* Amount */}
          <div>
            <label className="block text-xs font-medium text-ink-2 mb-1.5">Amount</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-muted">$</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={e => set('amount', e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-line bg-surface pl-7 pr-3.5 py-2.5 text-sm text-ink placeholder-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>
          </div>

          {/* Receipt Upload */}
          <div>
            <label className="block text-xs font-medium text-ink-2 mb-1.5">Receipt <span className="text-muted">(optional)</span></label>
            {form.receipt ? (
              <div className="flex items-center justify-between rounded-lg border border-line bg-canvas px-3.5 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <Receipt size={14} className="shrink-0 text-ink-2" />
                  <span className="text-sm text-ink truncate">{form.receipt.name}</span>
                </div>
                <button onClick={() => set('receipt', null)} className="ml-2 shrink-0 text-muted hover:text-bad transition-colors">
                  <X size={14} />
                </button>
              </div>
            ) : (
              <div
                onDrop={handleDrop}
                onDragOver={e => { e.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onClick={() => fileRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors ${
                  dragging ? 'border-accent bg-accent-tint' : 'border-line hover:border-ink/20 hover:bg-canvas'
                }`}
              >
                <Upload size={20} className="text-muted" />
                <p className="text-xs text-muted">Drop image or PDF, or <span className="text-accent">browse</span></p>
                <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={e => handleFile(e.target.files[0])} />
              </div>
            )}
          </div>

          {err && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5">
              <AlertTriangle size={13} className="shrink-0 text-bad" />
              <p className="text-xs text-bad">{err}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-line px-6 py-4 flex items-center gap-3">
          <button onClick={onClose} className="flex-1 rounded-lg border border-line bg-canvas py-2.5 text-sm font-medium text-ink hover:bg-ink/5 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 rounded-lg bg-accent py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50 transition-all"
          >
            {saving ? 'Saving…' : 'Save Expense'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function Expenses() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const now = new Date()
  const [viewYear,  setViewYear]  = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())
  const [slideOpen, setSlideOpen] = useState(false)
  const [deleting,  setDeleting]  = useState(null)

  const yearMonth = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`
  const qKey = ['expenses', user?.id, yearMonth]

  const { data: expenses = [], isLoading: loading } = useQuery({
    queryKey: qKey,
    queryFn:  () => fetchExpenses(user.id, yearMonth),
    enabled:  !!user,
  })

  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11) }
    else setViewMonth(m => m - 1)
  }
  const nextMonth = () => {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0) }
    else setViewMonth(m => m + 1)
  }

  const handleSaved = (expense) => {
    if (expense.date.slice(0, 7) === yearMonth) {
      queryClient.setQueryData(qKey, prev =>
        [expense, ...(prev ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
      )
    }
    queryClient.invalidateQueries({ queryKey: ['dashboard', user.id] })
  }

  const handleDelete = async (id) => {
    setDeleting(id)
    queryClient.setQueryData(qKey, prev => (prev ?? []).filter(e => e.id !== id))
    const { error } = await supabase.from('expenses').delete().eq('id', id)
    if (error) queryClient.invalidateQueries({ queryKey: qKey })
    setDeleting(null)
    queryClient.invalidateQueries({ queryKey: ['dashboard', user.id] })
  }

  const total = expenses.reduce((sum, e) => sum + (e.amount || 0), 0)

  return (
    <div className="space-y-6">
      {/* Top bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button onClick={prevMonth} aria-label="Previous month" className="rounded-lg border border-line bg-canvas p-2 text-ink-2 hover:bg-ink/5 hover:text-ink transition-colors">
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-[9rem] text-center text-sm font-semibold text-ink">
            {monthLabel(viewYear, viewMonth)}
          </span>
          <button onClick={nextMonth} aria-label="Next month" className="rounded-lg border border-line bg-canvas p-2 text-ink-2 hover:bg-ink/5 hover:text-ink transition-colors">
            <ChevronRight size={16} />
          </button>
        </div>

        <button
          onClick={() => setSlideOpen(true)}
          className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover transition-all"
        >
          <Plus size={15} />
          <span className="hidden sm:inline">Add Expense</span>
          <span className="sm:hidden">Add</span>
        </button>
      </div>

      {/* Summary card */}
      <div className="rounded-card border border-line bg-surface p-5">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-2">Total Expenses</p>
        <p className="mt-1.5 text-3xl font-bold tracking-tight text-ink">
          ${total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </p>
        <p className="mt-1 text-xs text-muted">{expenses.length} expense{expenses.length !== 1 ? 's' : ''} in {monthLabel(viewYear, viewMonth)}</p>
      </div>

      {/* Expense list */}
      <div className="rounded-card border border-line bg-surface overflow-hidden">
        {loading ? (
          <div className="space-y-0 divide-y divide-line">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between px-6 py-4 animate-pulse">
                <div className="space-y-2">
                  <div className="h-3 w-32 rounded-full bg-canvas" />
                  <div className="h-2.5 w-20 rounded-full bg-canvas" />
                </div>
                <div className="h-3 w-14 rounded-full bg-canvas" />
              </div>
            ))}
          </div>
        ) : expenses.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Receipt size={32} className="text-line" />
            <p className="mt-3 text-sm text-muted">No expenses recorded for this month.</p>
            <button onClick={() => setSlideOpen(true)} className="mt-3 text-xs font-medium text-accent hover:text-accent transition-colors">
              Add your first expense →
            </button>
          </div>
        ) : (
          <>
            {/* Desktop table header */}
            <div className="hidden md:grid grid-cols-[1fr_160px_1fr_100px_36px] gap-4 border-b border-line px-6 py-3">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">Description</p>
              <p className="text-xs font-medium uppercase tracking-wider text-muted">Category</p>
              <p className="text-xs font-medium uppercase tracking-wider text-muted">Date</p>
              <p className="text-xs font-medium uppercase tracking-wider text-muted text-right">Amount</p>
              <div />
            </div>

            <div className="divide-y divide-line">
              {expenses.map(exp => (
                <div key={exp.id} className="group px-4 md:px-6 py-4 hover:bg-canvas transition-colors">
                  {/* Mobile layout */}
                  <div className="flex items-start justify-between md:hidden">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${CATEGORY_COLORS[exp.category] ?? CATEGORY_COLORS['Other']}`}>
                          {exp.category}
                        </span>
                        <span className="text-xs text-muted">{fmtDate(exp.date)}</span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-ink">{exp.description || <span className="text-muted italic">No description</span>}</p>
                      {exp.receipt_url && (
                        <a href={exp.receipt_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-accent hover:text-accent">
                          <ExternalLink size={10} />
                          Receipt
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-2 ml-3 shrink-0">
                      <p className="text-sm font-bold text-ink">${exp.amount.toFixed(2)}</p>
                      <button
                        onClick={() => handleDelete(exp.id)}
                        aria-label={`Delete ${exp.description || 'expense'}`}
                        disabled={deleting === exp.id}
                        className="rounded-md p-1 text-ink hover:bg-red-50 hover:text-bad transition-colors disabled:opacity-40"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Desktop layout */}
                  <div className="hidden md:grid grid-cols-[1fr_160px_1fr_100px_36px] gap-4 items-center">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{exp.description || <span className="text-muted italic">No description</span>}</p>
                      {exp.receipt_url && (
                        <a href={exp.receipt_url} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-xs text-accent hover:text-accent">
                          <ExternalLink size={10} />
                          View receipt
                        </a>
                      )}
                    </div>
                    <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${CATEGORY_COLORS[exp.category] ?? CATEGORY_COLORS['Other']}`}>
                      {exp.category}
                    </span>
                    <p className="text-sm text-ink-2">{fmtDate(exp.date)}</p>
                    <p className="text-sm font-semibold text-ink text-right">${exp.amount.toFixed(2)}</p>
                    <button
                      onClick={() => handleDelete(exp.id)}
                        aria-label={`Delete ${exp.description || 'expense'}`}
                      disabled={deleting === exp.id}
                      className="justify-self-center rounded-md p-1.5 text-ink opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-bad transition-all disabled:opacity-40"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <ExpenseSlideOver
        open={slideOpen}
        onClose={() => setSlideOpen(false)}
        userId={user?.id}
        onSaved={handleSaved}
      />
    </div>
  )
}
