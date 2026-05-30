// 30-min slots from 8:00 AM → 5:30 PM  (20 slots, 4×5 grid in the form)
export const TIME_SLOTS = Array.from({ length: 20 }, (_, i) => {
  const totalMins = 8 * 60 + i * 30
  const h = Math.floor(totalMins / 60)
  const m = totalMins % 60
  const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  const period = h < 12 ? 'AM' : 'PM'
  const display = h === 12 ? 12 : h > 12 ? h - 12 : h
  const label = `${display}:${String(m).padStart(2, '0')} ${period}`
  return { value, label }
})

// Seed bookings — all in the week of 2026-05-26 so the calendar shows them immediately
export const SEED_BOOKINGS = [
  {
    id: 'BK-001',
    client: 'Marcus Webb',
    serviceId: 'full_detail',
    date: '2026-05-26',
    time: '09:00',
    carType: 'suv',
    notes: '',
    status: 'confirmed',
    price: 210,
  },
  {
    id: 'BK-002',
    client: 'Priya Nair',
    serviceId: 'interior_clean',
    date: '2026-05-26',
    time: '13:00',
    carType: 'sedan',
    notes: 'Bring extra vacuums',
    status: 'confirmed',
    price: 75,
  },
  {
    id: 'BK-003',
    client: 'Jordan Lee',
    serviceId: 'exterior_wash',
    date: '2026-05-27',
    time: '10:00',
    carType: 'sedan',
    notes: 'Parked on the street',
    status: 'pending',
    price: 45,
  },
  {
    id: 'BK-004',
    client: 'Sam Torres',
    serviceId: 'full_detail',
    date: '2026-05-28',
    time: '08:00',
    carType: 'truck',
    notes: '',
    status: 'confirmed',
    price: 205,
  },
  {
    id: 'BK-005',
    client: 'Alex Kim',
    serviceId: 'paint_correction',
    date: '2026-05-30',
    time: '09:00',
    carType: 'suv',
    notes: 'Multiple scratches on hood',
    status: 'confirmed',
    price: 430,
  },
]
