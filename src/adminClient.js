import { createClient } from '@supabase/supabase-js'
import { createContext, createElement, useContext, useEffect, useState } from 'react'
import { url, key, tabStorage } from './supabase'

// Sesi admin disimpan terpisah (storageKey berbeda) dari sesi pengguna,
// sehingga login admin di satu tab tidak mengeluarkan akun pengguna di tab lain.
export const adminSb = createClient(url, key, {
  auth: { storageKey: 'sj-admin-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage: tabStorage },
})

export const arpc = async (name, args) => {
  const { data, error } = await adminSb.rpc(name, args)
  if (error) throw error
  return data
}

const Ctx = createContext(null)
export const useAdminAuth = () => useContext(Ctx)

export function AdminAuthProvider({ children }) {
  const [session, setSession] = useState(undefined)
  const [isAdmin, setIsAdmin] = useState(null) // null = belum dicek

  useEffect(() => {
    adminSb.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: sub } = adminSb.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session === undefined) return
    if (!session) { setIsAdmin(false); return }
    let alive = true
    setIsAdmin(null)
    adminSb.rpc('sj_is_admin').then(({ data }) => {
      if (!alive) return
      if (data) setIsAdmin(true)
      else { setIsAdmin(false); adminSb.auth.signOut({ scope: 'local' }) }
    })
    return () => { alive = false }
  }, [session])

  const value = {
    session,
    user: session?.user || null,
    isAdmin: isAdmin === true,
    loading: session === undefined || (!!session && isAdmin === null),
    profile: isAdmin === true && session ? { email: session.user.email, role: 'admin' } : null,
    signOut: () => { try { localStorage.removeItem('sj-admin-last-active') } catch { /* abaikan */ } return adminSb.auth.signOut({ scope: 'local' }) },
  }
  return createElement(Ctx.Provider, { value }, children)
}
