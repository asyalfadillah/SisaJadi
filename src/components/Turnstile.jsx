import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'

// Kunci situs publik. Default = kunci uji Cloudflare (selalu lolos). Ganti lewat VITE_TURNSTILE_SITE_KEY.
export const TURNSTILE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '1x00000000000000000000AA'
const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

let loader
const loadScript = () => {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (!loader) loader = new Promise((res, rej) => {
    const s = document.createElement('script')
    s.src = SRC; s.async = true
    s.onload = () => res(window.turnstile)
    s.onerror = () => { loader = null; rej(new Error('Gagal memuat Cloudflare')) }
    document.head.appendChild(s)
  })
  return loader
}

const Turnstile = forwardRef(function Turnstile({ onToken, onError }, ref) {
  const box = useRef(null)
  const id = useRef(null)
  useImperativeHandle(ref, () => ({
    reset() { onToken(''); try { id.current != null && window.turnstile?.reset(id.current) } catch { /* abaikan */ } },
    start() { try { id.current != null && window.turnstile?.execute(id.current) } catch { /* abaikan */ } },
    ready() { return id.current != null },
  }))
  useEffect(() => {
    let dead = false
    loadScript().then((t) => {
      if (dead || !box.current) return
      id.current = t.render(box.current, {
        sitekey: TURNSTILE_KEY, theme: 'light', language: 'id', execution: 'execute', appearance: 'always',
        callback: (tok) => onToken(tok),
        'expired-callback': () => onToken(''),
        'timeout-callback': () => onToken(''),
        'error-callback': (code) => { onToken(''); onError?.(String(code || '')); return true },
      })
    }).catch(() => onError?.('load'))
    return () => { dead = true; try { id.current != null && window.turnstile?.remove(id.current) } catch { /* abaikan */ } id.current = null }
  }, []) // eslint-disable-line
  return <div ref={box} className="turnstile" />
})
export default Turnstile
