export const SEED_CLIENTS = [
  {
    id: 'CL-001',
    name: 'Marcus Webb',
    email: 'marcus@example.com',
    phone: '(555) 012-3456',
    notes: 'Prefers early morning appointments.',
    vehicles: [
      { id: 'V-001', make: 'Toyota', model: 'Tundra',        year: 2021, color: 'Midnight Black',    plate: 'MRK-0022' },
      { id: 'V-002', make: 'BMW',    model: 'X5',            year: 2019, color: 'Alpine White',      plate: 'MRK-8833' },
    ],
    jobs: [
      { id: 'J-001', date: '2026-05-22', service: 'Full Detail',   price: 210, notes: '' },
      { id: 'J-002', date: '2026-02-14', service: 'Exterior Wash', price: 75,  notes: 'Pre-event wash' },
      { id: 'J-003', date: '2025-11-08', service: 'Full Detail',   price: 210, notes: '' },
      { id: 'J-004', date: '2025-08-20', service: 'Ceramic Coat',  price: 330, notes: 'New car protection package' },
    ],
  },
  {
    id: 'CL-002',
    name: 'Priya Nair',
    email: 'priya@example.com',
    phone: '(555) 234-5678',
    notes: '',
    vehicles: [
      { id: 'V-003', make: 'Honda', model: 'Civic', year: 2023, color: 'Sonic Gray', plate: 'PRY-4421' },
    ],
    jobs: [
      { id: 'J-005', date: '2026-05-24', service: 'Interior Clean', price: 75,  notes: '' },
      { id: 'J-006', date: '2026-03-01', service: 'Full Detail',    price: 180, notes: '' },
      { id: 'J-007', date: '2025-12-15', service: 'Exterior Wash',  price: 45,  notes: '' },
    ],
  },
  {
    id: 'CL-003',
    name: 'Jordan Lee',
    email: 'jordan@example.com',
    phone: '(555) 345-6789',
    notes: '',
    vehicles: [
      { id: 'V-004', make: 'Mazda', model: 'CX-5', year: 2020, color: 'Soul Red Crystal', plate: 'JOR-7714' },
    ],
    jobs: [
      { id: 'J-008', date: '2026-04-30', service: 'Exterior Wash', price: 45, notes: '' },
      { id: 'J-009', date: '2026-01-22', service: 'Interior Clean', price: 75, notes: '' },
    ],
  },
  {
    id: 'CL-004',
    name: 'Sam Torres',
    email: 'sam@example.com',
    phone: '(555) 456-7890',
    notes: 'Has 3 vehicles — call ahead to confirm which one.',
    vehicles: [
      { id: 'V-005', make: 'Chevy', model: 'Silverado',      year: 2022, color: 'Northsky Blue', plate: 'SAM-1188' },
      { id: 'V-006', make: 'Jeep',  model: 'Grand Cherokee', year: 2018, color: 'Velvet Red',    plate: 'SAM-4432' },
      { id: 'V-007', make: 'Honda', model: 'Odyssey',        year: 2021, color: 'Sonic Gray',    plate: 'SAM-9901' },
    ],
    jobs: [
      { id: 'J-010', date: '2026-05-10', service: 'Full Detail',    price: 205, notes: '' },
      { id: 'J-011', date: '2026-03-25', service: 'Interior Clean', price: 115, notes: 'Van — road trip prep' },
      { id: 'J-012', date: '2026-01-15', service: 'Full Detail',    price: 205, notes: '' },
      { id: 'J-013', date: '2025-10-30', service: 'Engine Bay',     price: 105, notes: '' },
      { id: 'J-014', date: '2025-08-12', service: 'Full Detail',    price: 205, notes: '' },
      { id: 'J-015', date: '2025-06-01', service: 'Exterior Wash',  price: 70,  notes: '' },
    ],
  },
  {
    id: 'CL-005',
    name: 'Alex Kim',
    email: 'alex@example.com',
    phone: '(555) 567-8901',
    notes: '',
    vehicles: [
      { id: 'V-008', make: 'Tesla', model: 'Model Y', year: 2024, color: 'Pearl White', plate: 'AXK-5507' },
    ],
    jobs: [
      { id: 'J-016', date: '2026-05-18', service: 'Paint Correction', price: 430, notes: 'Multiple scratches on hood' },
      { id: 'J-017', date: '2026-04-02', service: 'Ceramic Coat',     price: 330, notes: '' },
    ],
  },
  {
    id: 'CL-006',
    name: 'Dana Brooks',
    email: 'dana@example.com',
    phone: '(555) 678-9012',
    notes: '',
    vehicles: [
      { id: 'V-009', make: 'Subaru', model: 'Outback', year: 2020, color: 'Magnetite Gray', plate: 'DNB-3317' },
      { id: 'V-010', make: 'Nissan', model: 'Altima',  year: 2022, color: 'Storm Blue',     plate: 'DNB-6624' },
    ],
    jobs: [
      { id: 'J-018', date: '2026-04-15', service: 'Full Detail',    price: 180, notes: '' },
      { id: 'J-019', date: '2026-02-28', service: 'Exterior Wash',  price: 45,  notes: '' },
      { id: 'J-020', date: '2025-12-10', service: 'Interior Clean', price: 75,  notes: '' },
    ],
  },
]

// ─── Computed helpers (used in both grid cards and detail view) ───────────────
export function totalJobs(client)  { return client.jobs.length }
export function totalSpent(client) { return client.jobs.reduce((s, j) => s + j.price, 0) }
export function lastServiceDate(client) {
  if (!client.jobs.length) return null
  return [...client.jobs].sort((a, b) => b.date.localeCompare(a.date))[0].date
}

// ─── Vehicle color → CSS color (best-effort mapping for the dot indicator) ───
const COLOR_CSS = {
  'midnight black':  '#1e293b', 'alpine white':    '#f1f5f9',
  'soul red crystal':'#dc2626', 'northsky blue':   '#1d4ed8',
  'velvet red':      '#9f1239', 'sonic gray':      '#64748b',
  'magnetite gray':  '#475569', 'storm blue':      '#1e40af',
  'pearl white':     '#f0f9ff', 'pearl':           '#f0f9ff',
  black:  '#1e293b', white:  '#f8fafc', silver: '#94a3b8',
  gray:   '#64748b', red:    '#ef4444', blue:   '#3b82f6',
  green:  '#22c55e', yellow: '#eab308', gold:   '#ca8a04',
}

export function colorToCss(name) {
  return COLOR_CSS[name?.toLowerCase()] ?? '#94a3b8'
}
