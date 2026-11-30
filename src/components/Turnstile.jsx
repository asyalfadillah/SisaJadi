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

const Turnstile = forwardRef(function Turnstile({ onToken, onError }, ref) {
  const holder = useRef(null)
  const state = useRef({ id: null, token: '', dead: false })
  const cb = useRef({ onToken, onError })
  cb.current = { onToken, onError }
  const [stuck, setStuck] = useState(false)
  const [info, setInfo] = useState('')

  useImperativeHandle(ref, () => ({
    reset() {
      const s = state.current
      s.token = ''; cb.current.onToken('')
      try { s.id != null && window.turnstile?.reset(s.id) } catch { /* abaikan */ }
    },
  }))

  // Widget dibuat SATU kali dan dibiarkan. Cloudflare yang mengulang sendiri di dalam kotaknya (retry:auto),
  // jadi kotak tidak hilang-muncul. Pembangunan ulang hanya lewat tombol manual.
  useEffect(() => {
    const s = state.current
    s.dead = false; s.token = ''
    const setTok = (t) => { s.token = t; cb.current.onToken(t); if (t) { setStuck(false); setInfo('') } }
    const mount = async () => {
      try {
        const t = await loadScript()
        if (s.dead || !holder.current || s.id != null) return
        const el = document.createElement('div')
        el.style.minHeight = '65px'
        holder.current.replaceChildren(el)
        s.id = t.render(el, {
          sitekey: TURNSTILE_KEY, theme: 'light', language: 'id', appearance: 'always',
          retry: 'auto', 'retry-interval': 4000, 'refresh-expired': 'auto',
          callback: (tok) => setTok(tok),
          'expired-callback': () => setTok(''),
          'timeout-callback': () => setTok(''),
          'before-interactive-callback': () => setInfo('Klik kotak verifikasi untuk melanjutkan.'),
          'after-interactive-callback': () => setInfo(''),
          'error-callback': (code) => { setTok(''); setInfo(`Verifikasi gagal${code ? ' (kode ' + code + ')' : ''}. Cloudflare mencoba lagi…`); cb.current.onError?.(String(code || '')); return true },
        })
      } catch { cb.current.onError?.('load'); setStuck(true) }
    }
    mount()
    const stuckTimer = setTimeout(() => { if (!s.token) setStuck(true) }, 15000)
    return () => {
      s.dead = true
      clearTimeout(stuckTimer)
      try { s.id != null && window.turnstile?.remove(s.id) } catch { /* abaikan */ }
      s.id = null
      if (holder.current) holder.current.replaceChildren()
    }
  }, [])

  const reload = () => {
    const s = state.current
    s.rebuilds = 0; setStuck(false)
    try { s.id != null && window.turnstile?.remove(s.id) } catch { /* abaikan */ }
    if (holder.current) holder.current.replaceChildren()
    loader = null
    // memicu efek ulang dengan memasang ulang elemen lewat key di induk tidak diperlukan; bangun langsung
    loadScript().then((t) => {
      if (!holder.current || s.token) return
      const el = document.createElement('div'); el.style.minHeight = '65px'; holder.current.appendChild(el); s.el = el
      s.id = t.render(el, {
        sitekey: TURNSTILE_KEY, theme: 'light', language: 'id', appearance: 'always', retry: 'auto', 'refresh-expired': 'auto',
        callback: (tok) => { s.token = tok; cb.current.onToken(tok); setStuck(false) },
        'expired-callback': () => { s.token = ''; cb.current.onToken('') },
        'error-callback': (c) => { cb.current.onError?.(String(c || '')); return true },
      })
    }).catch(() => cb.current.onError?.('load'))
    setTimeout(() => { if (!s.token) setStuck(true) }, 8000)
  }

  return (
    <div style={{ width: '100%' }}>
      <div ref={holder} className="turnstile" />
      {info && !stuck && <p className="muted" role="status" style={{ fontSize: 13, textAlign: 'center', margin: '6px 0 0' }}>{info}</p>}
      {stuck && <button type="button" className="link-btn" style={{ margin: '8px auto 0', display: 'block' }} onClick={reload}>Verifikasi macet? Muat ulang</button>}
    </div>
  )
})
export default Turnstile
