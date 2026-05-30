import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import { SERVICES as DEFAULT_SERVICES, ADDONS as DEFAULT_ADDONS } from '../data/estimateData'

const ServicesContext = createContext(null)

export function ServicesProvider({ children }) {
  const { user } = useAuth()
  const [services,  setServices]  = useState([])
  const [addons,    setAddons]    = useState([])
  const [loading,   setLoading]   = useState(true)

  const load = useCallback(async () => {
    if (!user) { setServices([]); setAddons([]); setLoading(false); return }
    setLoading(true)

    const { data, error } = await supabase
      .from('services')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at')

    if (error) {
      console.error('[ServicesContext] fetch failed:', error)
      setLoading(false)
      return
    }

    if (data.length === 0) {
      // Existing user who signed up before the services table existed — seed now
      const defaults = [
        ...DEFAULT_SERVICES.map(s => ({ user_id: user.id, name: s.label, price: s.price, enabled: true, is_addon: false, is_default: true })),
        ...DEFAULT_ADDONS.map(a => ({ user_id: user.id, name: a.label, price: a.price, enabled: true, is_addon: true,  is_default: true })),
      ]
      const { data: seeded, error: seedErr } = await supabase.from('services').insert(defaults).select()
      if (seedErr) { console.error('[ServicesContext] seed failed:', seedErr); setLoading(false); return }
      setServices((seeded ?? []).filter(r => !r.is_addon))
      setAddons((seeded ?? []).filter(r => r.is_addon))
    } else {
      setServices(data.filter(r => !r.is_addon))
      setAddons(data.filter(r => r.is_addon))
    }

    setLoading(false)
  }, [user?.id])

  useEffect(() => { load() }, [load])

  return (
    <ServicesContext.Provider value={{ services, addons, loading, refetch: load, setServices, setAddons }}>
      {children}
    </ServicesContext.Provider>
  )
}

export function useServices() {
  const ctx = useContext(ServicesContext)
  if (!ctx) throw new Error('useServices must be used inside <ServicesProvider>')
  return ctx
}
