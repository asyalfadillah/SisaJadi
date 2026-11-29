import { useEffect, useRef } from 'react'

export const IDLE_MS = 3 * 60 * 1000
const KEY = 'sj-last-active'
const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart', 'wheel']

// Keluar otomatis bila tidak ada aktivitas selama 3 menit (juga lintas tab dan saat tab dibuka kembali).
export function useIdleLogout(active, onIdle, storeKey = KEY) {
  const cb = useRef(onIdle)
  cb.current = onIdle
  useEffect(() => {
    if (!active) return
    const now = () => Date.now()
    const read = () => { try { return Number(localStorage.getItem(storeKey)) || 0 } catch { return 0 } }
    const mark = () => { try { localStorage.setItem(storeKey, String(now())) } catch { /* abaikan */ } }
    let last = now()
    const last0 = read()
    if (last0 && now() - last0 > IDLE_MS) { cb.current(); return }
    mark()
    let throttle = 0
    const bump = () => { const t = now(); last = t; if (t - throttle > 5000) { throttle = t; mark() } }
    const check = () => {
      const t = Math.max(last, read())
      if (now() - t >= IDLE_MS) cb.current()
    }
    EVENTS.forEach((e) => window.addEventListener(e, bump, { passive: true }))
    document.addEventListener('visibilitychange', check)
    const iv = setInterval(check, 5000)
    return () => { EVENTS.forEach((e) => window.removeEventListener(e, bump)); document.removeEventListener('visibilitychange', check); clearInterval(iv) }
  }, [active, storeKey])
}
