import { SERVICES, ADDONS } from '../data/estimateData'

const STATIC = [...SERVICES, ...ADDONS]

export function resolveServiceName(id, userServices = []) {
  if (!id) return '—'
  const dynamic = userServices.find(s => s.id === id)
  if (dynamic) return dynamic.name
  const fallback = STATIC.find(s => s.id === id)
  return fallback?.label ?? id
}
