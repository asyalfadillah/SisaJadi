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

const MAX_REBUILD = 6

const Turnstile = forwardRef(function Turnstile({ onToken, onError }, ref) {
  const holder = useRef(null)
  const state = useRef({ id: null, el: null, rebuilds: 0, token: '', dead: false, timer: null })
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

  useEffect(() => {
    const s = state.current
    s.dead = false; s.rebuilds = 0; s.token = ''

    const setTok = (t) => { s.token = t; cb.current.onToken(t); if (t) { setStuck(false); setInfo(''); s.rebuilds = 0 } }
    const destroy = () => {
      try { s.id != null && window.turnstile?.remove(s.id) } catch { /* abaikan */ }
      s.id = null
      if (holder.current) holder.current.replaceChildren()
      s.el = null
    }
    // Buat widget baru di elemen baru (tidak memakai ulang elemen lama yang mungkin rusak).
    const build = async () => {
      if (s.dead || s.token) return
      try {
        const t = await loadScript()
        if (s.dead || !holder.current || s.token) return
        destroy()
        const el = document.createElement('div')
        el.style.minHeight = '65px'
        holder.current.appendChild(el); s.el = el
        s.id = t.render(el, {
          sitekey: TURNSTILE_KEY, theme: 'light', language: 'id', appearance: 'always',
          retry: 'never', 'refresh-expired': 'auto', 'refresh-timeout': 'auto',
          callback: (tok) => setTok(tok),
          'expired-callback': () => setTok(''),
          'timeout-callback': () => setTok(''),
          'before-interactive-callback': () => setInfo('Klik kotak verifikasi untuk melanjutkan.'),
          'after-interactive-callback': () => setInfo(''),
          'error-callback': (code) => {
            setTok('')
            if (s.rebuilds < MAX_REBUILD) { s.rebuilds++; setInfo(`Verifikasi gagal${code ? ' (kode ' + code + ')' : ''}, mencoba lagi ${s.rebuilds}/${MAX_REBUILD}…`); setTimeout(build, 1500 * s.rebuilds) }
            else { setInfo(`Verifikasi gagal${code ? ' (kode ' + code + ')' : ''}.`); cb.current.onError?.(String(code || '')) }
            return true
          },
        })
      } catch {
        if (s.rebuilds < MAX_REBUILD) { s.rebuilds++; setTimeout(build, 1000 * s.rebuilds) } else cb.current.onError?.('load')
      }
    }
    // Penjaga: bila belum ada token tapi kotaknya hilang / kosong, bangun ulang.
    const watch = () => {
      if (s.dead || s.token) return
      const f = s.el?.querySelector('iframe')
      const ok = f && f.offsetHeight > 20 && f.offsetWidth > 20
      if (!ok && window.turnstile?.render && s.rebuilds < MAX_REBUILD) { s.rebuilds++; build() }
    }
    const wake = () => { if (!document.hidden && !s.token) { const f = s.el?.querySelector('iframe'); if (!f || f.offsetHeight < 20) build() } }

    build()
    const first = setTimeout(watch, 5000)
    s.timer = setInterval(watch, 6000)
    const stuckTimer = setTimeout(() => { if (!s.token) setStuck(true) }, 8000)
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('pageshow', wake)
    window.addEventListener('online', wake)
    return () => {
      s.dead = true
      clearTimeout(first); clearTimeout(stuckTimer); clearInterval(s.timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('pageshow', wake)
      window.removeEventListener('online', wake)
      destroy()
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
      {stuck && <button type="button" className="link-btn" style={{ margin: '8px auto 0', display: 'block' }} onClick={reload}>Verifikasi tidak muncul? Muat ulang</button>}
    </div>
  )
})
export default Turnstile
