import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { supabase } from '../supabase'
import { Bg, Logo, Spinner } from '../components/ui'
import Topbar from '../components/Topbar'
import PasswordInput, { passValid } from '../components/PasswordInput'

function PasswordForm({ onDone, submitLabel = 'Simpan Kata Sandi' }) {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async (e) => {
    e.preventDefault(); setErr('')
    if (!passValid(a)) return setErr('Kata sandi minimal 8 karakter, diawali huruf besar, dan memuat angka.')
    if (a !== b) return setErr('Konfirmasi kata sandi tidak sama.')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: a })
    setBusy(false)
    if (error) return setErr(/same|different/i.test(error.message) ? 'Kata sandi baru harus berbeda dari yang lama.' : /weak|Password should/i.test(error.message) ? 'Kata sandi terlalu lemah. Gunakan kombinasi huruf dan angka.' : error.message)
    onDone()
  }
  return (
    <form onSubmit={go}>
      {err && <div className="err" role="alert">{err}</div>}
      <div className="field"><label>Kata sandi baru</label><PasswordInput autoComplete="new-password" minLength={8} value={a} onChange={(e) => setA(e.target.value)} rules /></div>
      <div className="field"><label>Ulangi kata sandi baru</label><PasswordInput autoComplete="new-password" minLength={8} value={b} onChange={(e) => setB(e.target.value)} /></div>
      <button className="btn block" disabled={busy}>{busy ? 'Menyimpan…' : submitLabel}</button>
    </form>
  )
}

// Halaman dari tautan "Lupa kata sandi" di email
export function AturSandi() {
  const [st, setSt] = useState('cek') // cek | ok | invalid | selesai
  useEffect(() => {
    let alive = true
    const t = setTimeout(() => alive && setSt((s) => (s === 'cek' ? 'invalid' : s)), 4000)
    supabase.auth.getSession().then(({ data }) => { if (alive && data.session) setSt('ok') })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { if (alive && s) setSt((x) => (x === 'cek' ? 'ok' : x)) })
    return () => { alive = false; clearTimeout(t); sub.subscription.unsubscribe() }
  }, [])
  const done = async () => { await supabase.auth.signOut(); setSt('selesai') }
  return (
    <>
      <Bg />
      <div className="auth">
        <div className="card auth-box">
          <Logo size={22} />
          {st === 'cek' && <div style={{ padding: 30 }}><Spinner /></div>}
          {st === 'invalid' && <><h3 style={{ margin: '16px 0 6px' }}>Tautan tidak valid</h3><p className="muted" style={{ marginBottom: 16 }}>Tautan atur ulang kata sandi sudah kedaluwarsa atau sudah dipakai. Minta tautan baru dari halaman masuk.</p><Link to="/masuk" className="btn block">Ke halaman masuk</Link></>}
          {st === 'ok' && <><h3 style={{ margin: '16px 0 6px' }}>Buat kata sandi baru</h3><p className="muted" style={{ marginBottom: 14 }}>Gunakan minimal 8 karakter.</p><PasswordForm onDone={done} /></>}
          {st === 'selesai' && <div style={{ textAlign: 'center' }}><CheckCircle2 size={48} color="#2E7D4F" style={{ margin: '16px 0 8px' }} /><h3>Kata sandi diperbarui</h3><p className="muted" style={{ margin: '6px 0 16px' }}>Silakan masuk dengan kata sandi barumu.</p><Link to="/masuk" className="btn block">Masuk</Link></div>}
        </div>
      </div>
    </>
  )
}

// Menu Pengaturan > Kata sandi (juga untuk akun Google yang belum punya kata sandi)
export function GantiSandi() {
  const [ok, setOk] = useState(false)
  return (
    <>
      <Topbar title="Kata Sandi" sub="Buat atau ganti kata sandi akunmu" />
      <div className="card" style={{ padding: 24, maxWidth: 480 }}>
        {ok ? <div style={{ textAlign: 'center' }}><CheckCircle2 size={44} color="#2E7D4F" /><h3 style={{ margin: '10px 0 4px' }}>Kata sandi disimpan</h3><p className="muted">Kamu bisa masuk dengan email dan kata sandi ini, selain lewat Google.</p></div>
          : <><p className="muted" style={{ marginBottom: 14, fontSize: 15 }}>Akun yang masuk lewat Google belum punya kata sandi. Dengan mengisi di sini, kamu juga bisa masuk memakai email dan kata sandi.</p><PasswordForm onDone={() => setOk(true)} /></>}
      </div>
    </>
  )
}
