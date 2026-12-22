import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams, Navigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { Bg, Logo } from '../components/ui'
import Turnstile from '../components/Turnstile'
import Recaptcha, { RECAPTCHA_KEY } from '../components/Recaptcha'
import { isHuman, setHuman, verifyToken } from '../human'

const tsErrMsg = (c) => /^1102|^1101|^1100/.test(c)
  ? `Cloudflare menolak domain ini (kode ${c}). Tambahkan ${window.location.hostname} di Hostname Management widget Turnstile.`
  : /^1103|^1104|^1105|^1106/.test(c) ? `Site Key Turnstile tidak valid (kode ${c}).`
  : c === 'load' ? 'Skrip Cloudflare gagal dimuat. Matikan pemblokir iklan/VPN untuk situs ini lalu muat ulang.'
  : /^[36]00/.test(c) ? `Cloudflare tidak bisa memverifikasi browser ini (kode ${c}). Matikan VPN/ekstensi, atau coba jendela samaran, lalu tekan Lanjutkan lagi.`
  : `Verifikasi Cloudflare gagal${c ? ` (kode ${c})` : ''}. Muat ulang halaman dan coba lagi.`

// Gerbang sekali di awal: setelah lolos, seluruh situs (termasuk login user & admin) terbuka tanpa verifikasi lagi.
export default function Verifikasi() {
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const next = sp.get('next') && sp.get('next').startsWith('/') && !sp.get('next').startsWith('//') ? sp.get('next') : '/'
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const ts = useRef(null)
  const rc = useRef(null)
  const [rtoken, setRtoken] = useState('')
  const pressed = useRef(false)
  const retried = useRef(false)

  // Tidak ada verifikasi otomatis: Cloudflare baru dijalankan setelah pengguna menekan "Lanjutkan".
  const submit = async (token) => {
    try { await verifyToken(token); setHuman(); nav(next, { replace: true }) }
    catch { setErr('Verifikasi ditolak server. Coba lagi.'); setBusy(false); pressed.current = false; ts.current?.reset() }
  }
  // reCAPTCHA (kotak centang): token ada setelah pengguna mencentang; tombol Lanjutkan baru aktif saat itu.
  const goRecaptcha = async () => {
    if (busy || !rtoken) return
    setBusy(true); setErr('')
    try { await verifyToken(rtoken, 'recaptcha'); setHuman(); nav(next, { replace: true }) }
    catch { setErr('Verifikasi ditolak server. Coba lagi.'); setBusy(false); rc.current?.reset() }
  }
  const go = () => {
    if (RECAPTCHA_KEY) return goRecaptcha()
    if (busy) return
    setBusy(true); setErr(''); pressed.current = true; retried.current = false
    ts.current?.run()
  }
  useEffect(() => { document.title = 'Verifikasi · Sisa Jadi' }, [])
  if (isHuman()) return <Navigate to={next} replace />
  return (
    <>
      <Bg />
      <div className="auth">
      <div className="card auth-box" style={{ textAlign: 'center' }}>
        <div style={{ display: 'grid', placeItems: 'center', marginBottom: 10 }}><Logo size={22} /></div>
        <div className="modal-ico" style={{ margin: '6px auto 10px' }}><ShieldCheck size={30} /></div>
        <h2 style={{ margin: "0 0 16px" }}>Verifikasi dulu ya</h2>
        {RECAPTCHA_KEY ? (
          <div className="ts-wrap"><Recaptcha ref={rc} onToken={(t) => { setRtoken(t); if (t) setErr('') }}
            onError={(c) => setErr(c === 'load' ? 'Skrip Google gagal dimuat. Matikan pemblokir iklan atau VPN untuk situs ini lalu muat ulang.' : 'Verifikasi Google gagal. Muat ulang halaman dan coba lagi.')} /></div>
        ) : (
        <div className="ts-wrap"><Turnstile ref={ts} onToken={(t) => { if (t && pressed.current) { pressed.current = false; setErr(''); submit(t) } }} onError={(c) => {
          // Galat 300xxx/600xxx kerap sementara: ulangi otomatis satu kali sebelum menampilkan pesan.
          if (/^[36]00/.test(c) && !retried.current && pressed.current) { retried.current = true; setTimeout(() => ts.current?.run(), 800); return }
          setErr(tsErrMsg(c)); setBusy(false); pressed.current = false
        }} /></div>
        )}
        <button className="btn block" onClick={go} disabled={busy || (!!RECAPTCHA_KEY && !rtoken)} style={{ marginTop: 6 }}>{busy ? 'Memeriksa…' : 'Lanjutkan'}</button>
        {err && <div className="err" role="alert" style={{ marginTop: 10 }}>{err}</div>}
      </div>
      </div>
    </>
  )
}
