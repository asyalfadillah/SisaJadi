import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'

// Kunci situs reCAPTCHA v2 (kotak centang). Publik. Bila kosong, gerbang memakai Turnstile.
export const RECAPTCHA_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY || ''
const SRC = 'https://www.google.com/recaptcha/api.js?render=explicit&hl=id'

// Memuat skrip Google; bila belum siap dalam 4 detik pasang ulang tag baru (jaringan putus-putus).
let loader
const loadScript = () => {
  if (window.grecaptcha?.render) return Promise.resolve(window.grecaptcha)
  if (!loader) loader = new Promise((res, rej) => {
    const t0 = Date.now()
    let injected = 0
    const inject = () => {
      injected++
      const s = document.createElement('script')
      s.src = SRC + (injected > 1 ? '&_r=' + Date.now() : ''); s.async = true
      document.head.appendChild(s)
    }
    if (!document.querySelector('script[src^="https://www.google.com/recaptcha/api.js"]')) inject()
    let last = Date.now()
    const iv = setInterval(() => {
      if (window.grecaptcha?.render) { clearInterval(iv); res(window.grecaptcha); return }
      if (Date.now() - last > 4000 && injected < 4) { last = Date.now(); inject() }
      if (Date.now() - t0 > 20000) { clearInterval(iv); loader = null; rej(new Error('timeout')) }
    }, 150)
  })
  return loader
}

const Recaptcha = forwardRef(function Recaptcha({ onToken, onError }, ref) {
  const holder = useRef(null)
  const state = useRef({ id: null, dead: false })
  const cb = useRef({ onToken, onError })
  cb.current = { onToken, onError }
  const [stuck, setStuck] = useState(false)

  useImperativeHandle(ref, () => ({
    reset() { const s = state.current; try { s.id != null && window.grecaptcha?.reset(s.id) } catch { /* abaikan */ } cb.current.onToken('') },
  }))

  const build = (g) => {
    const s = state.current
    if (s.dead || !holder.current || s.id != null) return
    const el = document.createElement('div')
    holder.current.replaceChildren(el)
    s.id = g.render(el, {
      sitekey: RECAPTCHA_KEY,
      callback: (t) => { setStuck(false); cb.current.onToken(t) },
      'expired-callback': () => cb.current.onToken(''),
      'error-callback': () => cb.current.onError?.('error'),
    })
  }
  const start = () => loadScript().then((g) => g.ready ? g.ready(() => build(g)) : build(g)).catch(() => { cb.current.onError?.('load'); setStuck(true) })

  useEffect(() => {
    const s = state.current
    s.dead = false; s.id = null
    start()
    return () => {
      s.dead = true; s.id = null
      if (holder.current) holder.current.replaceChildren()
    }
  }, [])

  const reload = () => {
    const s = state.current
    setStuck(false); s.id = null
    if (holder.current) holder.current.replaceChildren()
    loader = null
    start()
  }

  return (
    <div style={{ width: '100%' }}>
      <div ref={holder} className="recaptcha" style={{ display: 'flex', justifyContent: 'center', minHeight: 78 }} />
      {stuck && <button type="button" className="link-btn" style={{ margin: '8px auto 0', display: 'block' }} onClick={reload}>Skrip gagal dimuat. Muat ulang</button>}
    </div>
  )
})
export default Recaptcha
