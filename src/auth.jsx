import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { lepasPushPerangkat } from './push'
import { supabase, toast, isPwa } from './supabase'

const IDLE_MS = 2 * 60 * 60 * 1000 // 2 jam tanpa aktivitas
const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined) // undefined = memuat
  const [profile, setProfile] = useState(null)

  const loadProfile = useCallback(async (s) => {
    if (!s) return setProfile(null)
    const m = s.user.user_metadata || {}
    const ambil = () => supabase.rpc('sj_ensure_profile', { p_name: m.full_name || m.name || null, p_business: m.business_name || null })
    let { data, error } = await ambil()
    if (error) { await new Promise((r) => setTimeout(r, 1500)); ({ data } = await ambil()) } // satu kali ulang bila jaringan putus sesaat
    // pertahankan referensi lama bila isinya sama, supaya form yang sedang diisi tidak ter-reset
    setProfile((old) => (JSON.stringify(old) === JSON.stringify(data || null) ? old : (data || null)))
  }, [])

  useEffect(() => {
    // Pembaruan token butuh jaringan; bila macet, jangan biarkan aplikasi menggantung di layar muat.
    // getSession tetap berjalan dan memulihkan sesi begitu jaringan kembali.
    const batas = setTimeout(() => setSession((s) => (s === undefined ? null : s)), 8000)
    supabase.auth.getSession().then(({ data }) => {
      clearTimeout(batas)
      setSession(data.session)
      loadProfile(data.session)
    }).catch(() => { clearTimeout(batas); setSession((s) => (s === undefined ? null : s)) })
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === 'PASSWORD_RECOVERY' && !window.location.pathname.startsWith('/atur-sandi')) { window.location.replace('/atur-sandi' + window.location.hash); return }
      setSession(s)
      setTimeout(() => loadProfile(s), 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [loadProfile])

  // Sesi berakhir otomatis bila lama tidak ada aktivitas (token tetap diperbarui otomatis oleh Supabase selama aktif).
  const uid = session?.user?.id
  useEffect(() => {
    if (!uid || isPwa) return // aplikasi terpasang di HP tetap masuk; batasnya 30 hari tidak dibuka (lihat supabase.js)
    let last = Date.now(), tick = 0
    const mark = () => { const n = Date.now(); if (n - tick > 5000) { tick = n; last = n } }
    const cek = () => {
      if (Date.now() - last > IDLE_MS) { lepasPushPerangkat().finally(() => supabase.auth.signOut()); toast('Sesi berakhir karena lama tidak aktif. Silakan masuk lagi.') }
    }
    const vis = () => { if (!document.hidden) cek() }
    const evs = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    evs.forEach((e) => window.addEventListener(e, mark, { passive: true }))
    document.addEventListener('visibilitychange', vis)
    const iv = setInterval(cek, 60000)
    return () => { evs.forEach((e) => window.removeEventListener(e, mark)); document.removeEventListener('visibilitychange', vis); clearInterval(iv) }
  }, [uid])

  const value = {
    session,
    user: session?.user || null,
    profile,
    loading: session === undefined,
    isAdmin: profile?.role === 'admin',
    refreshProfile: () => loadProfile(session),
    signOut: async () => { try { localStorage.removeItem('sj-last-active') } catch { /* abaikan */ } await lepasPushPerangkat(); return supabase.auth.signOut() },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useProfileCity() {
  const { profile } = useAuth()
  return { city: profile?.address || '' }
}
