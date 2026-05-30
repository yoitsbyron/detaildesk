import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Package, Search, AlertTriangle, RefreshCw, Pencil, Trash2, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

const CATEGORIES = ['Soaps & Shampoos', 'Waxes & Sealants', 'Interior Products', 'Tools & Equipment', 'Applicators', 'Other']
const UNITS      = ['oz', 'gallons', 'bottles', 'units', 'lbs', 'ml', 'L', 'pcs']

const CAT_COLORS = {
  'Soaps & Shampoos':  'text-blue-400 bg-blue-400/10',
  'Waxes & Sealants':  'text-violet-400 bg-violet-400/10',
  'Interior Products': 'text-emerald-400 bg-emerald-400/10',
  'Tools & Equipment': 'text-amber-400 bg-amber-400/10',
  'Applicators':       'text-orange-400 bg-orange-400/10',
  'Other':             'text-slate-400 bg-slate-400/10',
}

// ─── Product form modal (add / edit) ─────────────────────────────────────────
function ProductFormModal({ product, onSave, onClose }) {
  const [name,      setName]      = useState(product?.name      ?? '')
  const [category,  setCategory]  = useState(product?.category  ?? CATEGORIES[0])
  const [quantity,  setQuantity]  = useState(product != null    ? String(product.quantity) : '')
  const [unit,      setUnit]      = useState(product?.unit      ?? 'units')
  const [threshold, setThreshold] = useState(
    product?.low_stock_threshold != null ? String(product.low_stock_threshold) : ''
  )
  const [saving, setSaving] = useState(false)

  const canSave = name.trim() && quantity !== '' && !isNaN(parseFloat(quantity))

  const handleSave = async () => {
    if (!canSave || saving) return
    setSaving(true)
    await onSave({
      name:               name.trim(),
      category,
      quantity:           parseFloat(quantity),
      unit,
      low_stock_threshold: threshold !== '' ? parseFloat(threshold) : null,
    })
    setSaving(false)
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0f1117] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
          <h2 className="text-sm font-semibold text-white">{product ? 'Edit Product' : 'Add Product'}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors">
            <X size={15} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Product Name</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Car Shampoo"
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Category</label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-[#0f1117] px-3 py-2.5 text-sm text-white focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
            >
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">Quantity</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">Unit</label>
              <select
                value={unit}
                onChange={e => setUnit(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#0f1117] px-3 py-2.5 text-sm text-white focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
              >
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">
              Low Stock Threshold <span className="text-slate-600">(optional)</span>
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={threshold}
              onChange={e => setThreshold(e.target.value)}
              placeholder="e.g. 2"
              className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
            />
            <p className="mt-1 text-xs text-slate-600">Alert when stock is at or below this level</p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-white/5 px-5 py-4">
          <button onClick={onClose} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!canSave || saving}
            className="rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-medium text-white hover:from-blue-500 hover:to-indigo-500 disabled:opacity-40 transition-all"
          >
            {saving ? 'Saving...' : product ? 'Save Changes' : 'Add Product'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

// ─── Adjust quantity modal (restock / use) ────────────────────────────────────
function AdjustQuantityModal({ product, mode, onSave, onClose }) {
  const [amount, setAmount] = useState('')
  const [saving, setSaving] = useState(false)

  const parsed = parseFloat(amount) || 0
  const newQty = mode === 'restock'
    ? product.quantity + parsed
    : Math.max(0, product.quantity - parsed)

  const canSave = parsed > 0

  const handleSave = async () => {
    if (!canSave || saving) return
    setSaving(true)
    await onSave(product.id, newQty)
    setSaving(false)
  }

  const isNewLow = product.low_stock_threshold != null && newQty <= product.low_stock_threshold && newQty > 0
  const isNewOut = newQty === 0

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0f1117] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
          <h2 className="text-sm font-semibold text-white">
            {mode === 'restock' ? 'Restock' : 'Log Usage'} — {product.name}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors">
            <X size={15} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3">
            <p className="text-xs text-slate-500">Current stock</p>
            <p className="mt-0.5 text-xl font-bold text-white">
              {product.quantity}
              <span className="ml-1.5 text-sm font-normal text-slate-400">{product.unit}</span>
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">
              {mode === 'restock' ? 'Amount to add' : 'Amount used'}
            </label>
            <div className="relative">
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0"
                autoFocus
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 pr-12 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
              />
              {product.unit && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">{product.unit}</span>
              )}
            </div>
          </div>

          {parsed > 0 && (
            <div className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2.5">
              <span className="text-xs text-slate-500">New stock level</span>
              <span className={`text-sm font-semibold ${isNewOut ? 'text-red-400' : isNewLow ? 'text-orange-400' : 'text-emerald-400'}`}>
                {newQty} {product.unit}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-white/5 px-5 py-4">
          <button onClick={onClose} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!canSave || saving}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-40 transition-all ${
              mode === 'restock'
                ? 'bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500'
                : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500'
            }`}
          >
            {saving ? 'Saving...' : mode === 'restock' ? 'Restock' : 'Log Usage'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

// ─── Delete confirm modal ─────────────────────────────────────────────────────
function DeleteConfirmModal({ product, onConfirm, onClose }) {
  const [deleting, setDeleting] = useState(false)
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0f1117] shadow-2xl p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-500/10">
            <Trash2 size={15} className="text-red-400" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Delete {product.name}?</p>
            <p className="mt-1 text-xs text-slate-400">This will permanently remove the product from your inventory.</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-1">
          <button onClick={onClose} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors">
            Cancel
          </button>
          <button
            onClick={async () => { setDeleting(true); await onConfirm(product); setDeleting(false) }}
            disabled={deleting}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-40 transition-colors"
          >
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

// ─── Product card ─────────────────────────────────────────────────────────────
function ProductCard({ product, onRestock, onUse, onEdit, onDelete }) {
  const isOutOfStock = product.quantity === 0
  const isLowStock   = !isOutOfStock && product.low_stock_threshold != null && product.quantity <= product.low_stock_threshold

  const catStyle = CAT_COLORS[product.category] ?? CAT_COLORS['Other']

  const fillPct = product.low_stock_threshold
    ? Math.min(100, (product.quantity / (product.low_stock_threshold * 3)) * 100)
    : null

  return (
    <div className={`rounded-2xl border bg-dark-surface p-4 transition-colors ${
      isOutOfStock ? 'border-red-500/30' : isLowStock ? 'border-orange-500/30' : 'border-white/10'
    }`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${catStyle}`}>
          {product.category ?? 'Other'}
        </span>
        {isOutOfStock && (
          <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-400">Out of Stock</span>
        )}
        {isLowStock && (
          <span className="rounded-full bg-orange-500/10 px-2 py-0.5 text-xs font-medium text-orange-400">Low Stock</span>
        )}
      </div>

      <div className="mt-3">
        <p className="text-sm font-semibold text-white leading-snug">{product.name}</p>
        <p className={`mt-1 text-2xl font-bold tracking-tight ${
          isOutOfStock ? 'text-red-400' : isLowStock ? 'text-orange-400' : 'text-white'
        }`}>
          {product.quantity}
          <span className="ml-1.5 text-sm font-normal text-slate-400">{product.unit}</span>
        </p>
      </div>

      {fillPct !== null && (
        <div className="mt-2.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all ${
                isOutOfStock ? 'bg-red-500' : isLowStock ? 'bg-orange-400' : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.max(2, fillPct)}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Threshold: {product.low_stock_threshold} {product.unit}
          </p>
        </div>
      )}

      <div className="mt-4 flex items-center gap-2">
        <button
          onClick={() => onRestock(product)}
          className="flex-1 rounded-lg bg-emerald-500/10 px-2 py-1.5 text-xs font-medium text-emerald-400 hover:bg-emerald-500/20 transition-colors"
        >
          + Restock
        </button>
        <button
          onClick={() => onUse(product)}
          className="flex-1 rounded-lg bg-blue-500/10 px-2 py-1.5 text-xs font-medium text-blue-400 hover:bg-blue-500/20 transition-colors"
        >
          Use
        </button>
        <button
          onClick={() => onEdit(product)}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors"
          title="Edit"
        >
          <Pencil size={13} />
        </button>
        <button
          onClick={() => onDelete(product)}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-500/10 hover:text-red-400 transition-colors"
          title="Delete"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  )
}

// ─── Skeleton card ────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-white/10 bg-dark-surface p-4 animate-pulse">
      <div className="h-5 w-28 rounded-full bg-white/5" />
      <div className="mt-3 h-4 w-36 rounded-full bg-white/5" />
      <div className="mt-2 h-8 w-16 rounded-lg bg-white/5" />
      <div className="mt-4 flex gap-2">
        <div className="h-7 flex-1 rounded-lg bg-white/5" />
        <div className="h-7 flex-1 rounded-lg bg-white/5" />
        <div className="h-7 w-7 rounded-lg bg-white/5" />
        <div className="h-7 w-7 rounded-lg bg-white/5" />
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function Inventory() {
  const { user }       = useAuth()
  const queryClient    = useQueryClient()

  const [formProduct,  setFormProduct]  = useState(null)
  const [formOpen,     setFormOpen]     = useState(false)
  const [adjusting,    setAdjusting]    = useState(null)   // { product, mode }
  const [deleting,     setDeleting]     = useState(null)
  const [search,       setSearch]       = useState('')
  const [catFilter,    setCatFilter]    = useState('All')

  const { data: items = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['inventory', user?.id],
    queryFn:  async () => {
      const { data, error } = await supabase
        .from('inventory')
        .select('*')
        .eq('user_id', user.id)
        .order('name')
      if (error) throw error
      return data
    },
    enabled: !!user,
  })

  const filtered = items.filter(p => {
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase())
    const matchCat    = catFilter === 'All' || p.category === catFilter
    return matchSearch && matchCat
  })

  const lowStockCount = items.filter(p =>
    p.low_stock_threshold != null && p.quantity <= p.low_stock_threshold
  ).length

  const openAdd  = ()  => { setFormProduct(null); setFormOpen(true) }
  const openEdit = (p) => { setFormProduct(p);    setFormOpen(true) }

  const handleSaveProduct = async (fields) => {
    if (formProduct?.id) {
      await supabase.from('inventory').update(fields).eq('id', formProduct.id).eq('user_id', user.id)
    } else {
      await supabase.from('inventory').insert({ ...fields, user_id: user.id })
    }
    queryClient.invalidateQueries({ queryKey: ['inventory', user?.id] })
    setFormOpen(false)
    setFormProduct(null)
  }

  const handleAdjust = async (id, newQty) => {
    await supabase.from('inventory').update({ quantity: newQty }).eq('id', id).eq('user_id', user.id)
    queryClient.invalidateQueries({ queryKey: ['inventory', user?.id] })
    setAdjusting(null)
  }

  const handleDelete = async (product) => {
    await supabase.from('inventory').delete().eq('id', product.id).eq('user_id', user.id)
    queryClient.invalidateQueries({ queryKey: ['inventory', user?.id] })
    setDeleting(null)
  }

  return (
    <div className="space-y-6">
      {isError && (
        <div className="flex items-center justify-between rounded-2xl border border-red-500/20 bg-red-500/5 px-5 py-4">
          <div className="flex items-center gap-3">
            <AlertTriangle size={15} className="shrink-0 text-red-400" />
            <p className="text-sm text-red-300">Something went wrong loading inventory.</p>
          </div>
          <button onClick={refetch} className="flex shrink-0 items-center gap-1.5 ml-4 text-xs font-medium text-red-400 hover:text-red-300 transition-colors">
            <RefreshCw size={12} />
            Try again
          </button>
        </div>
      )}

      {!isLoading && lowStockCount > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-orange-500/20 bg-orange-500/5 px-5 py-3.5">
          <AlertTriangle size={15} className="shrink-0 text-orange-400" />
          <p className="text-sm text-orange-300">
            <span className="font-semibold">{lowStockCount} product{lowStockCount > 1 ? 's are' : ' is'} running low.</span>
            {' '}Review and restock soon.
          </p>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="relative flex-1 w-full sm:w-auto">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search products..."
            className="w-full rounded-xl border border-white/10 bg-dark-surface py-2.5 pl-9 pr-4 text-sm text-white placeholder:text-slate-600 focus:border-blue-500/50 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
          />
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20 shrink-0"
        >
          <Plus size={16} />
          Add Product
        </button>
      </div>

      {/* Category filters */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {['All', ...CATEGORIES].map(cat => (
          <button
            key={cat}
            onClick={() => setCatFilter(cat)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              catFilter === cat
                ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                : 'border border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-dark-surface py-20 text-center">
          <Package size={36} className="text-white/10" />
          <p className="mt-3 text-sm text-slate-500">
            {items.length === 0 ? 'No products yet.' : 'No products match your search.'}
          </p>
          {items.length === 0 && (
            <button onClick={openAdd} className="mt-3 text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors">
              Add your first product →
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              onRestock={p => setAdjusting({ product: p, mode: 'restock' })}
              onUse={p    => setAdjusting({ product: p, mode: 'use' })}
              onEdit={openEdit}
              onDelete={p => setDeleting(p)}
            />
          ))}
        </div>
      )}

      {formOpen && (
        <ProductFormModal
          product={formProduct}
          onSave={handleSaveProduct}
          onClose={() => { setFormOpen(false); setFormProduct(null) }}
        />
      )}

      {adjusting && (
        <AdjustQuantityModal
          product={adjusting.product}
          mode={adjusting.mode}
          onSave={handleAdjust}
          onClose={() => setAdjusting(null)}
        />
      )}

      {deleting && (
        <DeleteConfirmModal
          product={deleting}
          onConfirm={handleDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  )
}
