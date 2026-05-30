export const SERVICES = [
  { id: 'exterior_wash',  label: 'Exterior Wash',      description: 'Hand wash, rinse & dry',         price: 60  },
  { id: 'interior_clean', label: 'Interior Clean',     description: 'Vacuum, wipe-down & windows',    price: 150 },
  { id: 'full_detail',    label: 'Full Detail',        description: 'Complete interior + exterior',   price: 250 },
  { id: 'engine_bay',     label: 'Engine Bay',         description: 'Degrease & detail engine bay',   price: 60  },
  { id: 'pet_hair',       label: 'Pet Hair Removal',   description: 'Full interior pet hair removal', price: 50  },
  { id: 'odor_elim',      label: 'Odor Elimination',   description: 'Deep deodorizing treatment',     price: 40  },
]

export const ADDONS = [
  { id: 'air_freshener', label: 'Air Freshener', price: 10 },
]

export const CAR_TYPES = [
  { id: 'sedan', label: 'Sedan', surcharge: 0  },
  { id: 'suv',   label: 'SUV',   surcharge: 30 },
  { id: 'truck', label: 'Truck', surcharge: 25 },
  { id: 'van',   label: 'Van',   surcharge: 40 },
]

// minutes per service — used by the weekly calendar to size booking blocks
export const SERVICE_DURATIONS = {
  exterior_wash:  60,
  interior_clean: 90,
  full_detail:    180,
  ceramic_coat:   45,
  engine_bay:     60,
  pet_hair:       45,
  odor_elim:      30,
}

export function calcTotal(serviceIds, addonIds, carTypeId) {
  const serviceTotal = serviceIds.reduce(
    (sum, id) => sum + (SERVICES.find(s => s.id === id)?.price ?? 0),
    0,
  )
  const surcharge = CAR_TYPES.find(c => c.id === carTypeId)?.surcharge ?? 0
  const addonTotal = addonIds.reduce(
    (sum, id) => sum + (ADDONS.find(a => a.id === id)?.price ?? 0),
    0,
  )
  return serviceTotal + surcharge + addonTotal
}
