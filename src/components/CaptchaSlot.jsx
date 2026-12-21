import { forwardRef, useImperativeHandle, useRef } from 'react'
import Turnstile from './Turnstile'

// Token Turnstile sekali pakai untuk CAPTCHA bawaan Supabase Auth (login, daftar, lupa sandi, kirim ulang).
// Pakai: const cap = useRef(); const token = await cap.current.get(); ... lalu cap.current.reset()
// Kotak hanya tampil bila Cloudflare meminta interaksi; selain itu tidak terlihat.
const CaptchaSlot = forwardRef(function CaptchaSlot(_, ref) {
  const ts = useRef(null)
  const pending = useRef(null)
  const retried = useRef(false)

  const settle = (fn, v) => { const p = pending.current; if (!p) return; pending.current = null; clearTimeout(p.timer); fn === 'ok' ? p.res(v) : p.rej(new Error('captcha ' + v)) }

  useImperativeHandle(ref, () => ({
    get() {
      return new Promise((res, rej) => {
        if (pending.current) { rej(new Error('captcha busy')); return }
        retried.current = false
        const timer = setTimeout(() => settle('err', 'timeout'), 25000)
        pending.current = { res, rej, timer }
        ts.current?.run()
      })
    },
    reset() { ts.current?.reset() },
  }))

  return (
    <Turnstile ref={ts}
      onToken={(t) => { if (t) settle('ok', t) }}
      onError={(c) => {
        if (/^[36]00/.test(c) && !retried.current && pending.current) { retried.current = true; setTimeout(() => ts.current?.run(), 800); return }
        settle('err', c || 'gagal')
      }} />
  )
})
export default CaptchaSlot
