import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'

// Kunci situs publik. Default = kunci uji Cloudflare (selalu lolos). Ganti lewat VITE_TURNSTILE_SITE_KEY.
export const TURNSTILE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '1x00000000000000000000AA'
const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

// Menunggu skrip Cloudflare siap (tag-nya juga dimuat lebih awal dari index.html).
let loader
const loadScript = () => {
  if (window.turnstile?.render) return Promise.resolve(window.turnstile)
  if (!loader) loader = new Promise((res, rej) => {
    if (!document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile"]')) {
      const s = document.createElement('script'); s.src = SRC; s.async = true; document.head.appendChild(s)
    }
    const t0 = Date.now()
    const iv = setInterval(() => {
      if (window.turnstile?.render) { clearInterval(iv); res(window.turnstile) }
      else if (Date.now() - t0 > 15000) { clearInterval(iv); loader = null; rej(new Error('timeout')) }
    }, 100)
  })
  return loader
}

const Turnstile = forwardRef(function Turnstile({ onToken, onError }, ref) {
  const box = useRef(null)
  const id = useRef(null)
  const tries = useRef(0)
  const tokenRef = useRef('')
  const cb = useRef({ onToken, onError })
  cb.current = { onToken, onError }
  const [stuck, setStuck] = useState(false)

  const setTok = (t) => { tokenRef.current = t; cb.current.onToken(t); if (t) setStuck(false) }
  const clear = () => { try { id.current != null && window.turnstile?.remove(id.current) } catch { /* abaikan */ } id.current = null; if (box.current) box.current.innerHTML = '' }

  const mount = useCallback(async () => {
    try {
      const t = await loadScript()
      if (!box.current) return
      clear()
      id.current = t.render(box.current, {
        sitekey: TURNSTILE_KEY, theme: 'light', language: 'id',
        callback: (tok) => setTok(tok),
        'expired-callback': () => setTok(''),
        'timeout-callback': () => setTok(''),
        'error-callback': (code) => { setTok(''); cb.current.onError?.(String(code || '')); return true },
      })
      // bila iframe tidak muncul dalam 3 detik, ulangi (maks 4x)
      const n = ++tries.current
      setTimeout(() => {
        if (!box.current || tokenRef.current) return
        if (!box.current.querySelector('iframe') && n === tries.current && n < 5) mount()
      }, 3000)
    } catch { cb.current.onError?.('load') }
  }, [])

  useImperativeHandle(ref, () => ({
    reset() { setTok(''); try { id.current != null && window.turnstile?.reset(id.current) } catch { /* abaikan */ } },
  }))

  useEffect(() => {
    mount()
    const stuckTimer = setTimeout(() => { if (!tokenRef.current) setStuck(true) }, 7000)
    const onVis = () => { if (!document.hidden && !tokenRef.current && box.current && !box.current.querySelector('iframe')) mount() }
    document.addEventListener('visibilitychange', onVis)
    return () => { clearTimeout(stuckTimer); document.removeEventListener('visibilitychange', onVis); clear() }
  }, [mount])

  return (
    <div style={{ width: '100%' }}>
      <div ref={box} className="turnstile" />
      {stuck && <button type="button" className="link-btn" style={{ margin: '8px auto 0', display: 'block' }} onClick={() => { tries.current = 0; setStuck(false); mount(); setTimeout(() => !tokenRef.current && setStuck(true), 7000) }}>Verifikasi tidak muncul? Muat ulang</button>}
    </div>
  )
})
export default Turnstile
