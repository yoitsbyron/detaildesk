import { useState, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { X, Download, Upload, CheckCircle2, AlertTriangle, FileText } from 'lucide-react'
import { supabase } from '../../lib/supabase'

// ── CSV parsing ───────────────────────────────────────────────────────────────

function parseCsvLine(line) {
  const result = []
  let cur = ''
  let inQuote = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') {
      if (inQuote && line[i + 1] === '"') { cur += '"'; i++ }
      else inQuote = !inQuote
    } else if (c === ',' && !inQuote) {
      result.push(cur); cur = ''
    } else {
      cur += c
    }
  }
  result.push(cur)
  return result
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim())
  if (lines.length < 2) return null
  const headers = parseCsvLine(lines[0]).map(h => h.trim().toLowerCase().replace(/\s+/g, '_'))
  if (!headers.includes('name')) return null
  const rows = []
  for (let i = 1; i < lines.length; i++) {
    const vals = parseCsvLine(lines[i])
    const row = {}
    headers.forEach((h, j) => { row[h] = (vals[j] ?? '').trim() })
    if (row.name) rows.push(row)
  }
  return rows
}

// ── Template download ─────────────────────────────────────────────────────────

function downloadTemplate() {
  const header = 'name,email,phone,address,city,state,zip,vehicle_make,vehicle_model,vehicle_year,vehicle_color,license_plate'
  const ex1    = 'John Smith,john@example.com,(555) 123-4567,123 Main St,Austin,TX,78701,Toyota,Camry,2020,Silver,ABC123'
  const ex2    = 'Jane Doe,jane@example.com,(555) 987-6543,456 Oak Ave,Denver,CO,80202,Honda,Civic,2019,Blue,XYZ789'
  const blob   = new Blob([[header, ex1, ex2].join('\n')], { type: 'text/csv' })
  const url    = URL.createObjectURL(blob)
  const a      = Object.assign(document.createElement('a'), { href: url, download: 'detaildesk_clients_template.csv' })
  a.click()
  URL.revokeObjectURL(url)
}

// ── Main component ────────────────────────────────────────────────────────────

export default function CsvImportModal({ open, onClose, userId, onImportComplete }) {
  const [step,       setStep]       = useState('upload')  // upload | preview | importing | done
  const [rows,       setRows]       = useState([])
  const [parseError, setParseError] = useState(null)
  const [dragging,   setDragging]   = useState(false)
  const [progress,   setProgress]   = useState({ done: 0, total: 0, failed: 0 })
  const [result,     setResult]     = useState(null)
  const fileRef = useRef(null)

  const reset = () => {
    setStep('upload'); setRows([]); setParseError(null)
    setDragging(false); setProgress({ done: 0, total: 0, failed: 0 }); setResult(null)
  }

  const handleClose = () => {
    if (step === 'importing') return
    reset(); onClose()
  }

  const processFile = (file) => {
    setParseError(null)
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setParseError('Please select a .csv file.'); return
    }
    const reader = new FileReader()
    reader.onload = (e) => {
      const parsed = parseCsv(e.target.result)
      if (!parsed) {
        setParseError('Could not read the file. Make sure it has a "name" column and matches the template format.'); return
      }
      if (parsed.length === 0) {
        setParseError('No valid rows found. Make sure the name column is filled in.'); return
      }
      setRows(parsed)
      setStep('preview')
    }
    reader.readAsText(file)
  }

  const onDrop = useCallback((e) => {
    e.preventDefault(); setDragging(false)
    processFile(e.dataTransfer.files[0])
  }, [])

  const onDragOver = (e) => { e.preventDefault(); setDragging(true) }
  const onDragLeave = () => setDragging(false)

  const runImport = async () => {
    setStep('importing')
    let imported = 0, vehicles = 0, failed = 0

    for (let i = 0; i < rows.length; i++) {
      setProgress({ done: i, total: rows.length, failed })
      const row = rows[i]
      try {
        const { data: client, error: clientErr } = await supabase
          .from('clients')
          .insert({
            user_id: userId,
            name:    row.name,
            email:   row.email   || null,
            phone:   row.phone   || null,
            address: row.address || null,
            city:    row.city    || null,
            state:   row.state   || null,
            zip:     row.zip     || null,
          })
          .select('id')
          .single()

        if (clientErr) { failed++; continue }

        const hasVehicle = row.vehicle_make || row.vehicle_model || row.vehicle_year || row.vehicle_color || row.license_plate
        if (hasVehicle) {
          const { error: vErr } = await supabase.from('vehicles').insert({
            client_id:     client.id,
            make:          row.vehicle_make  || null,
            model:         row.vehicle_model || null,
            year:          row.vehicle_year  ? parseInt(row.vehicle_year, 10) : null,
            color:         row.vehicle_color || null,
            license_plate: row.license_plate || null,
          })
          if (!vErr) vehicles++
        }
        imported++
      } catch {
        failed++
      }
    }

    setProgress({ done: rows.length, total: rows.length, failed })
    setResult({ imported, vehicles, failed })
    setStep('done')
    if (imported > 0) onImportComplete()
  }

  if (!open) return null

  const previewRows   = rows.slice(0, 5)
  const extraRows     = rows.length - previewRows.length
  const pct           = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-in" onClick={handleClose} />
      <div className="relative w-full max-w-xl rounded-2xl border border-white/10 bg-dark-surface shadow-2xl shadow-black/60 animate-fade-in-up">

        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/5 px-6 py-5">
          <div>
            <h2 className="text-base font-semibold text-white">
              {step === 'upload'    && 'Import Clients'}
              {step === 'preview'   && `Preview Import — ${rows.length} client${rows.length !== 1 ? 's' : ''}`}
              {step === 'importing' && 'Importing…'}
              {step === 'done'      && 'Import Complete'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {step === 'upload'    && 'Import from Jobber, HouseCall Pro, or any spreadsheet'}
              {step === 'preview'   && 'Review before importing — this cannot be undone'}
              {step === 'importing' && 'Please wait, do not close this window'}
              {step === 'done'      && 'Your clients are ready to use'}
            </p>
          </div>
          {step !== 'importing' && (
            <button onClick={handleClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors">
              <X size={18} />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="px-6 py-5">

          {/* ── Upload step ── */}
          {step === 'upload' && (
            <div className="space-y-4">
              {/* Template download */}
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3.5">
                <div>
                  <p className="text-sm font-medium text-white">Step 1 — Download the template</p>
                  <p className="mt-0.5 text-xs text-slate-500">Fill it in with your client data, then upload it below</p>
                </div>
                <button
                  onClick={downloadTemplate}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors ml-4"
                >
                  <Download size={13} />
                  Template
                </button>
              </div>

              {/* Drop zone */}
              <div>
                <p className="mb-2 text-sm font-medium text-white">Step 2 — Upload your CSV</p>
                <div
                  onClick={() => fileRef.current?.click()}
                  onDrop={onDrop}
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 transition-all ${
                    dragging
                      ? 'border-blue-500/60 bg-blue-500/5'
                      : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
                  }`}
                >
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${dragging ? 'bg-blue-500/15' : 'bg-white/5'}`}>
                    <Upload size={20} className={dragging ? 'text-blue-400' : 'text-slate-500'} />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium text-white">Drop your CSV here</p>
                    <p className="mt-0.5 text-xs text-slate-500">or click to browse</p>
                  </div>
                  <p className="text-[11px] text-slate-600">.csv files only</p>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={e => { processFile(e.target.files[0]); e.target.value = '' }}
                />
              </div>

              {parseError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3">
                  <AlertTriangle size={14} className="shrink-0 text-red-400 mt-0.5" />
                  <p className="text-xs text-red-300">{parseError}</p>
                </div>
              )}
            </div>
          )}

          {/* ── Preview step ── */}
          {step === 'preview' && (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-xl border border-white/10">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-white/5 bg-white/[0.03]">
                      {['Name', 'Email', 'Phone', 'Vehicle'].map(h => (
                        <th key={h} className="px-3 py-2.5 text-left font-semibold uppercase tracking-wider text-slate-500">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {previewRows.map((row, i) => {
                      const vehicle = [row.vehicle_year, row.vehicle_make, row.vehicle_model].filter(Boolean).join(' ')
                      return (
                        <tr key={i} className="hover:bg-white/[0.02]">
                          <td className="px-3 py-2.5 font-medium text-white">{row.name || '—'}</td>
                          <td className="px-3 py-2.5 text-slate-400 truncate max-w-[140px]">{row.email || '—'}</td>
                          <td className="px-3 py-2.5 text-slate-400 whitespace-nowrap">{row.phone || '—'}</td>
                          <td className="px-3 py-2.5 text-slate-400">{vehicle || '—'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {extraRows > 0 && (
                <p className="text-xs text-slate-500 text-center">
                  <FileText size={11} className="inline mr-1" />
                  + {extraRows} more row{extraRows !== 1 ? 's' : ''} not shown
                </p>
              )}

              <p className="text-xs text-slate-600 leading-relaxed">
                Each row creates a new client. Duplicates are not checked — review the list before importing.
              </p>
            </div>
          )}

          {/* ── Importing step ── */}
          {step === 'importing' && (
            <div className="space-y-5 py-4">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 shrink-0 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <div className="h-4 w-4 rounded-full border-2 border-blue-400 border-t-transparent animate-spin" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">
                    Importing client {Math.min(progress.done + 1, progress.total)} of {progress.total}…
                  </p>
                  {progress.failed > 0 && (
                    <p className="text-xs text-amber-400 mt-0.5">{progress.failed} row{progress.failed !== 1 ? 's' : ''} skipped so far</p>
                  )}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-500 mb-1.5">
                  <span>{pct}%</span>
                  <span>{progress.done} / {progress.total}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-500 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ── Done step ── */}
          {step === 'done' && result && (
            <div className="space-y-3 py-2">
              {result.imported > 0 && (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
                  <CheckCircle2 size={16} className="shrink-0 text-emerald-400" />
                  <p className="text-sm text-emerald-300 font-medium">
                    {result.imported} client{result.imported !== 1 ? 's' : ''} imported successfully
                  </p>
                </div>
              )}
              {result.vehicles > 0 && (
                <div className="flex items-center gap-3 rounded-xl border border-blue-500/20 bg-blue-500/5 px-4 py-3">
                  <CheckCircle2 size={16} className="shrink-0 text-blue-400" />
                  <p className="text-sm text-blue-300 font-medium">
                    {result.vehicles} vehicle{result.vehicles !== 1 ? 's' : ''} created
                  </p>
                </div>
              )}
              {result.failed > 0 && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3">
                  <AlertTriangle size={16} className="shrink-0 text-amber-400" />
                  <p className="text-sm text-amber-300 font-medium">
                    {result.failed} row{result.failed !== 1 ? 's' : ''} skipped due to errors
                  </p>
                </div>
              )}
              {result.imported === 0 && result.failed === rows.length && (
                <p className="text-xs text-slate-500 text-center">No clients were imported. The CSV may have an issue — download the template and try again.</p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-white/5 px-6 py-4">
          {step === 'upload' && (
            <button
              onClick={handleClose}
              className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-white/10 transition-colors"
            >
              Cancel
            </button>
          )}

          {step === 'preview' && (
            <>
              <button
                onClick={() => { setRows([]); setStep('upload') }}
                className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-white/10 transition-colors"
              >
                Back
              </button>
              <button
                onClick={runImport}
                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20"
              >
                <Upload size={14} />
                Import {rows.length} client{rows.length !== 1 ? 's' : ''}
              </button>
            </>
          )}

          {step === 'done' && (
            <button
              onClick={handleClose}
              className="rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:from-blue-500 hover:to-indigo-500 transition-all shadow-lg shadow-blue-500/20"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
