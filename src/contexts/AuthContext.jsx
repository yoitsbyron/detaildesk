import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  // undefined = still resolving, null = confirmed no session, object = signed in
  const [user,    setUser]    = useState(undefined)
  const [loading, setLoading] = useState(true)
  // null = plan not yet loaded, 'free' | 'pro' = resolved
  const [plan,    setPlan]    = useState(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  // After user resolves: ensure profile row exists, then read the plan
  useEffect(() => {
    if (!user) { setPlan(null); return }

    supabase
      .from('profiles')
      // Insert with plan='free' only if no row exists yet (ignoreDuplicates skips on conflict)
      .upsert({ id: user.id, plan: 'free' }, { onConflict: 'id', ignoreDuplicates: true })
      .then(() =>
        supabase.from('profiles').select('plan').eq('id', user.id).maybeSingle()
      )
      .then(({ data }) => setPlan(data?.plan ?? 'free'))
  }, [user])

  const signIn = (email, password) =>
    supabase.auth.signInWithPassword({ email, password })

  const signUp = (email, password) =>
    supabase.auth.signUp({ email, password })

  const signOut = () => supabase.auth.signOut()

  const refreshPlan = () => {
    if (!user) return
    supabase.from('profiles').select('plan').eq('id', user.id).maybeSingle()
      .then(({ data }) => setPlan(data?.plan ?? 'free'))
  }

  return (
    <AuthContext.Provider value={{ user, loading, plan, setPlan, signIn, signUp, signOut, refreshPlan }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
