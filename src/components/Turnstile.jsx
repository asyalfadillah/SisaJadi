import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'

// Kunci situs publik. Default = kunci uji Cloudflare (selalu lolos). Ganti lewat VITE_TURNSTILE_SITE_KEY.
export const TURNSTILE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '1x00000000000000000000AA'
const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

// Memuat skrip Cloudflare. Bila belum siap dalam 4 detik (jaringan putus-putus / tag awal gagal), pasang ulang tag baru.
let loader
const loadScript = () => {
  if (window.turnstile?.render) return Promise.resolve(window.turnstile)
  if (!loader) loader = new Promise((res, rej) => {
    const t0 = Date.now()
    let injected = 0
    const inject = () => {
      injected++
      const s = document.createElement('script')
      s.src = SRC + (injected > 1 ? '&_r=' + Date.now() : ''); s.async = true
      document.head.appendChild(s)
    }
    if (!document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile"]')) inject()
    let last = Date.now()
    const iv = setInterval(() => {
      if (window.turnstile?.render) { clearInterval(iv); res(window.turnstile); return }
      if (Date.now() - last > 4000 && injected < 4) { last = Date.now(); inject() }
      if (Date.now() - t0 > 20000) { clearInterval(iv); loader = null; rej(new Error('timeout')) }
    }, 150)
  })
  return loader
}

// Mode manual: tantangan Cloudflare TIDAK jalan sendiri. Baru dimulai saat run() dipanggil
// (mis. pengguna menekan tombol). Kotak verifikasi hanya muncul bila Cloudflare memang butuh interaksi.
const Turnstile = forwardRef(function Turnstile({ onToken, onError }, ref) {
  const holder = useRef(null)
  const state = useRef({ id: null, token: '', dead: false, ran: false, want: false })
  const cb = useRef({ onToken, onError })
  cb.current = { onToken, onError }
  const [stuck, setStuck] = useState(false)

  const start = () => {
    const s = state.current
    if (s.id == null || !window.turnstile) return
    try {
      if (s.ran) window.turnstile.reset(s.id)
      s.ran = true; s.token = ''
      window.turnstile.execute(s.id)
    } catch { cb.current.onError?.('load') }
  }

  useImperativeHandle(ref, () => ({
    run() { state.current.want = true; start() },
    reset() { const s = state.current; s.token = ''; try { s.id != null && window.turnstile?.reset(s.id) } catch { /* abaikan */ } },
  }))

  const build = (t) => {
    const s = state.current
    if (s.dead || !holder.current || s.id != null) return
    const el = document.createElement('div')
    holder.current.replaceChildren(el)
    s.id = t.render(el, {
      sitekey: TURNSTILE_KEY, theme: 'light', language: 'id',
      execution: 'execute', appearance: 'interaction-only',
      retry: 'auto', 'retry-interval': 4000, 'refresh-expired': 'manual',
      callback: (tok) => { s.token = tok; setStuck(false); cb.current.onToken(tok) },
      'expired-callback': () => { s.token = ''; cb.current.onToken('') },
      'timeout-callback': () => { s.token = '' },
      'error-callback': (code) => { s.token = ''; cb.current.onError?.(String(code || '')); return true },
    })
    if (s.want) start()
  }

  useEffect(() => {
    const s = state.current
    s.dead = false; s.id = null; s.ran = false
    loadScript().then(build).catch(() => { cb.current.onError?.('load'); setStuck(true) })
    return () => {
      s.dead = true
      try { s.id != null && window.turnstile?.remove(s.id) } catch { /* abaikan */ }
      s.id = null
      if (holder.current) holder.current.replaceChildren()
    }
  }, [])

  const reload = () => {
    const s = state.current
    setStuck(false)
    try { s.id != null && window.turnstile?.remove(s.id) } catch { /* abaikan */ }
    s.id = null; s.ran = false
    if (holder.current) holder.current.replaceChildren()
    loader = null
    loadScript().then(build).catch(() => { cb.current.onError?.('load'); setStuck(true) })
  }

  return (
    <div style={{ width: '100%' }}>
      <div ref={holder} className="turnstile" />
      {stuck && <button type="button" className="link-btn" style={{ margin: '8px auto 0', display: 'block' }} onClick={reload}>Skrip gagal dimuat. Muat ulang</button>}
    </div>
  )
})
export default Turnstile
