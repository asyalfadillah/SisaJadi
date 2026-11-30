import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams, Navigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { Bg, Logo } from '../components/ui'
import Turnstile from '../components/Turnstile'
import { isHuman, setHuman, verifyToken } from '../human'

const tsErrMsg = (c) => /^1102|^1101|^1100/.test(c)
  ? `Cloudflare menolak domain ini (kode ${c}). Tambahkan ${window.location.hostname} di Hostname Management widget Turnstile.`
  : /^1103|^1104|^1105|^1106/.test(c) ? `Site Key Turnstile tidak valid (kode ${c}).`
  : c === 'load' ? 'Skrip Cloudflare gagal dimuat. Matikan pemblokir iklan/VPN untuk situs ini lalu muat ulang.'
  : `Verifikasi Cloudflare gagal${c ? ` (kode ${c})` : ''}. Muat ulang halaman dan coba lagi.`

// Gerbang sekali di awal: setelah lolos, seluruh situs (termasuk login user & admin) terbuka tanpa verifikasi lagi.
export default function Verifikasi() {
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const next = sp.get('next') && sp.get('next').startsWith('/') && !sp.get('next').startsWith('//') ? sp.get('next') : '/'
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [key, setKey] = useState(0)
  const [token, setToken] = useState('')

  // Tidak lanjut otomatis: pengguna menekan "Lanjutkan" sendiri setelah widget Cloudflare selesai.
  const go = async () => {
    if (!token || busy) return
    setBusy(true); setErr('')
    try { await verifyToken(token); setHuman(); nav(next, { replace: true }) }
    catch { setErr('Verifikasi ditolak server. Coba lagi.'); setBusy(false); setToken(''); setKey((k) => k + 1) }
  }
  useEffect(() => { document.title = 'Verifikasi · SisaJadi' }, [])
  if (isHuman()) return <Navigate to={next} replace />
  return (
    <>
      <Bg />
      <div className="auth">
      <div className="card auth-box" style={{ textAlign: 'center' }}>
        <div style={{ display: 'grid', placeItems: 'center', marginBottom: 10 }}><Logo size={22} /></div>
        <div className="modal-ico" style={{ margin: '6px auto 10px' }}><ShieldCheck size={30} /></div>
        <h2 style={{ margin: '0 0 6px' }}>Verifikasi dulu ya</h2>
        <p className="muted" style={{ margin: '0 0 16px' }}>Pastikan kamu manusia. Selesaikan verifikasi Cloudflare, lalu tekan Lanjutkan. Cukup sekali, setelah itu tidak perlu verifikasi lagi.</p>
        <div className="ts-wrap"><Turnstile key={key} onToken={(t) => { setToken(t); if (t) setErr("") }} onError={(c) => setErr(tsErrMsg(c))} /></div>
        <button className="btn block" onClick={go} disabled={!token || busy} style={{ marginTop: 6 }}>{busy ? 'Memeriksa…' : 'Lanjutkan'}</button>
        {err && <div className="err" role="alert" style={{ marginTop: 10 }}>{err}</div>}
      </div>
      </div>
    </>
  )
}
