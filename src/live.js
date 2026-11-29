import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

// Mengembalikan angka "tick" yang naik setiap ada perubahan di tabel yang dipantau (realtime),
// saat tab kembali aktif, dan tiap 45 detik sebagai cadangan. Pakai tick sebagai dependensi useEffect pemuat data.
export function useLive(tables, client = supabase) {
  const [tick, setTick] = useState(0)
  const key = tables.join(',')
  useEffect(() => {
    let t
    const bump = () => { clearTimeout(t); t = setTimeout(() => setTick((x) => x + 1), 350) }
    const ch = client.channel('live-' + Math.random().toString(36).slice(2))
    key.split(',').filter(Boolean).forEach((tb) => ch.on('postgres_changes', { event: '*', schema: 'public', table: tb }, bump))
    ch.subscribe()
    const onVis = () => { if (!document.hidden) bump() }
    document.addEventListener('visibilitychange', onVis)
    const iv = setInterval(() => { if (!document.hidden) bump() }, 45000)
    return () => { clearTimeout(t); clearInterval(iv); document.removeEventListener('visibilitychange', onVis); client.removeChannel(ch) }
  }, [key, client])
  return tick
}

// true bila ini muat ulang karena tick (bukan perubahan filter) — agar daftar tidak berkedip
export function useIsRefresh(...deps) {
  const prev = useRef(null)
  const k = JSON.stringify(deps)
  const same = prev.current === k
  prev.current = k
  return same
}
