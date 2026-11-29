import { useCallback, useEffect, useRef, useState } from 'react'

const KEY = 'sj-pos'
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null') } catch { return null } }

export function useGeo(auto = false) {
  const [pos, setPos] = useState(read())
  const [err, setErr] = useState('')
  const ask = useCallback(() => new Promise((res) => {
    if (!navigator.geolocation) { setErr('Lokasi tidak didukung peramban ini.'); return res(null) }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const v = { lat: p.coords.latitude, lng: p.coords.longitude }
        try { sessionStorage.setItem(KEY, JSON.stringify(v)) } catch {}
        setPos(v); setErr(''); res(v)
      },
      () => { setErr('Izin lokasi ditolak.'); res(null) },
      { timeout: 8000 }
    )
  }), [])
  useEffect(() => { if (auto && !pos) ask() }, [auto, pos, ask])
  return { pos, err, ask }
}

// Lokasi langsung (diperbarui saat pengguna bergerak). Dipakai di Peta.
export function useWatchGeo() {
  const [pos, setPos] = useState(read())
  const [acc, setAcc] = useState(null)
  const [err, setErr] = useState('')
  const [on, setOn] = useState(false)
  const id = useRef(null)
  const stop = useCallback(() => { if (id.current != null) navigator.geolocation?.clearWatch(id.current); id.current = null; setOn(false) }, [])
  const start = useCallback(() => {
    if (!navigator.geolocation) { setErr('Lokasi tidak didukung peramban ini.'); return }
    if (id.current != null) return
    setErr('')
    id.current = navigator.geolocation.watchPosition(
      (p) => {
        const v = { lat: p.coords.latitude, lng: p.coords.longitude }
        try { sessionStorage.setItem(KEY, JSON.stringify(v)) } catch { /* abaikan */ }
        setPos(v); setAcc(p.coords.accuracy); setErr(''); setOn(true)
      },
      (e) => { setOn(false); id.current = null; setErr(e.code === 1 ? 'Izin lokasi ditolak. Aktifkan lewat ikon gembok di bilah alamat.' : 'Lokasi belum bisa didapat.') },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    )
  }, [])
  useEffect(() => { start(); return stop }, [start, stop])
  return { pos, acc, err, on, start, stop }
}
