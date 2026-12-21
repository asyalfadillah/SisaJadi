import InstagramLink from '../components/Instagram'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, LogOut, MailCheck } from 'lucide-react'
import { Bg, Logo, Spinner } from '../components/ui'
import { supabase } from '../supabase'
import { useAuth } from '../auth'
import PasswordInput, { passValid } from '../components/PasswordInput'
import CaptchaSlot from '../components/CaptchaSlot'

const GoogleIcon = () => (
  <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.1.8-4.6l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
)

export default function Auth() {
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const { user, loading, profile, isAdmin } = useAuth()
  const [mode, setMode] = useState(sp.get('daftar') ? 'daftar' : 'masuk')
  const [f, setF] = useState({ name: '', business: '', phone: '', email: '', password: '' })
  const cap = useRef(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(() => { try { if (sessionStorage.getItem('sj-admin-block')) { sessionStorage.removeItem('sj-admin-block'); return 'Akun ini tidak bisa masuk dari halaman ini.' } } catch { /* abaikan */ } return '' })
  const [info, setInfo] = useState('')
  const [sentTo, setSentTo] = useState('') // email yang baru dikirimi konfirmasi
  const [cool, setCool] = useState(0)
  useEffect(() => { if (cool <= 0) return; const t = setTimeout(() => setCool(cool - 1), 1000); return () => clearTimeout(t) }, [cool])
  const [loggedOut, setLoggedOut] = useState(() => { try { if (sessionStorage.getItem('sj-idle')) { sessionStorage.removeItem('sj-idle'); return true } } catch { /* abaikan */ } return false })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  // Profil gagal dimuat (jaringan lambat) tidak boleh menahan di layar muat; aplikasi tetap bisa dibuka tanpa profil.
  const [lama, setLama] = useState(false)
  const menungguProfil = !!user && !profile
  useEffect(() => { if (!menungguProfil) { setLama(false); return } const t = setTimeout(() => setLama(true), 5000); return () => clearTimeout(t) }, [menungguProfil])

  if (loading) return <Spinner />
  const nx = sp.get('next') || ''
  const next = nx === '/sisajadiadmin' ? '/sisajadiadmin' : /^\/app\/sisa\/\d{1,12}$/.test(nx) ? nx : '/app'
  if (user && !profile && !lama) return <Spinner />
  if (user) return <Navigate to={isAdmin ? '/sisajadiadmin' : next} replace />

  const msg = (e) => {
    const m = e?.message || ''
    if (/Invalid login/i.test(m)) return 'Email atau kata sandi salah.'
    if (m === 'PASS_RULE') return 'Kata sandi minimal 8 karakter, diawali huruf besar, dan memuat angka.'
    if (/already registered|already been registered/i.test(m)) return 'Email sudah terdaftar. Silakan masuk.'
    if (/Email not confirmed/i.test(m)) return 'Email belum dikonfirmasi. Cek kotak masuk emailmu.'
    if (/provider is not enabled|Unsupported provider/i.test(m)) return 'Login Google belum diaktifkan di Supabase. Gunakan email dulu.'
    if (m === 'ADMIN_BLOCK') return 'Akun ini tidak bisa masuk dari halaman ini.'
    if (/rate limit|too many/i.test(m)) return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.'
    if (/captcha/i.test(m)) return 'Verifikasi keamanan gagal. Muat ulang halaman, matikan VPN atau pemblokir iklan, lalu coba lagi.'
    if (/Password should be/i.test(m)) return 'Kata sandi minimal 6 karakter.'
    const tunggu = m.match(/after (\d+) seconds?/i)
    if (tunggu) return `Tunggu ${tunggu[1]} detik sebelum meminta email lagi.`
    if (/hook|unexpected_failure|Unexpected status|Error sending|sending .*email|smtp/i.test(m)) return 'Email konfirmasi gagal dikirim. Coba lagi beberapa menit lagi. Kalau masih gagal, hubungi admin.'
    if (/Database error saving new user/i.test(m)) return 'Akun belum bisa dibuat saat ini. Coba lagi, atau hubungi admin.'
    if (/Unable to validate email|email_address_invalid|invalid format|email address .* is invalid/i.test(m)) return 'Alamat email tidak valid. Periksa penulisannya.'
    if (/Signups? not allowed|signups? .*disabled/i.test(m)) return 'Pendaftaran sedang ditutup sementara.'
    if (/fetch|network|Load failed|timeout/i.test(m)) return 'Tidak bisa terhubung ke server. Periksa koneksi internetmu lalu coba lagi.'
    if (m) console.error('[auth]', m)  // detail teknis hanya di konsol, tidak ditampilkan ke pengguna
    return 'Terjadi kesalahan. Coba lagi.'
  }

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setInfo(''); setBusy(true)
    try {
      const captchaToken = await cap.current.get()
      if (mode === 'lupa') {
        const { error } = await supabase.auth.resetPasswordForEmail(f.email.trim(), { redirectTo: window.location.origin + '/atur-sandi', captchaToken })
        if (error) throw error
        setInfo('Jika email ' + f.email.trim() + ' terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim. Cek kotak masuk dan folder spam.')
      } else if (mode === 'masuk') {
        const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password, options: { captchaToken } })
        if (error) throw error
        const { data: adm } = await supabase.rpc('sj_is_admin')
        if (adm) { await supabase.auth.signOut(); throw new Error('ADMIN_BLOCK') }
        nav(next, { replace: true })
      } else {
        if (!passValid(f.password)) throw new Error('PASS_RULE')
        const { data, error } = await supabase.auth.signUp({
          email: f.email, password: f.password,
          options: { data: { full_name: f.name, business_name: f.business, phone: f.phone }, emailRedirectTo: window.location.origin + '/akun-terverifikasi', captchaToken },
        })
        if (error) throw error
        // Email sudah terdaftar: Supabase tidak melapor error, tetapi daftar identitasnya kosong.
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('already registered')
        if (data.session) nav(next, { replace: true })
        else { setSentTo(f.email.trim()); setCool(60); setInfo('') }
      }
    } catch (e2) { setErr(msg(e2)) } finally { cap.current?.reset(); setBusy(false) }
  }

  const resend = async () => {
    if (cool > 0 || !sentTo) return
    setErr(''); setBusy(true)
    let error
    try {
      const captchaToken = await cap.current.get()
      ;({ error } = await supabase.auth.resend({ type: 'signup', email: sentTo, options: { emailRedirectTo: window.location.origin + '/akun-terverifikasi', captchaToken } }))
    } catch (e3) { error = e3 }
    cap.current?.reset(); setBusy(false)
    if (error) setErr(msg(error)); else { setCool(60); setInfo('Email konfirmasi dikirim ulang ke ' + sentTo + '.') }
  }

  const google = async () => {
    if (busy) return
    setErr(''); setBusy(true)
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin + '/app' } })
    if (error) { setErr(msg(error)); setBusy(false) }
  }

  return (
    <>
      <Bg />
      <AnimatePresence>
        {loggedOut && (
          <motion.div className="modal-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setLoggedOut(false)}>
            <motion.div className="card modal-box" role="alertdialog" aria-modal="true" aria-label="Akun telah logout" initial={{ scale: 0.92, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0 }} onClick={(e) => e.stopPropagation()}>
              <div className="modal-ico"><LogOut size={30} /></div>
              <h3>Akun telah logout</h3>
              <button className="btn block" autoFocus onClick={() => setLoggedOut(false)}>OK</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="auth">
        <motion.div className="card auth-box" initial={{ opacity: 0, y: 30, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5 }}>
          <CaptchaSlot ref={cap} />
          {sentTo ? (
            <div style={{ textAlign: 'center' }}>
              <div style={{ display: 'flex', justifyContent: 'center' }}><Logo size={22} /></div>
              <div className="modal-ico" style={{ margin: '22px auto 14px', background: '#E3F1E6', color: '#2E7D4F' }}><MailCheck size={34} /></div>
              <h2 style={{ margin: '0 0 8px' }}>Verifikasi emailmu dulu</h2>
              <p className="muted" style={{ margin: '0 0 6px', lineHeight: 1.7 }}>Kami mengirim email konfirmasi ke</p>
              <p style={{ margin: '0 0 14px', fontWeight: 700, wordBreak: 'break-all' }}>{sentTo}</p>
              <p className="muted" style={{ margin: '0 0 18px', lineHeight: 1.7, fontSize: 14 }}>Klik tautan di dalam email itu untuk mengaktifkan akunmu. Kalau belum ada, cek folder spam. Kamu baru bisa masuk setelah email diverifikasi.</p>
              {err && <div className="err" role="alert">{err}</div>}
              {info && <div className="ok">{info}</div>}
              <button type="button" className="btn block" onClick={resend} disabled={busy || cool > 0}>{cool > 0 ? `Kirim ulang email (${cool} dtk)` : 'Kirim ulang email konfirmasi'}</button>
              <button type="button" className="link-btn" style={{ display: 'block', margin: '14px auto 0' }} onClick={() => { setSentTo(''); setInfo(''); setErr(''); setMode('masuk') }}>Sudah verifikasi? Masuk</button>
              <button type="button" className="link-btn" style={{ display: 'block', margin: '8px auto 0' }} onClick={() => { setSentTo(''); setInfo(''); setErr('') }}>Salah email? Daftar ulang</button>
            </div>
          ) : (<>
          <Link to="/" className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, marginBottom: 14 }}><ArrowLeft size={16} /> Kembali ke beranda</Link>
          <Logo size={22} />
          {mode === 'lupa' ? <><h3 style={{ margin: '14px 0 4px' }}>Lupa kata sandi</h3><p className="muted" style={{ fontSize: 15, margin: '0 0 14px' }}>Masukkan email akunmu, kami kirim tautan untuk membuat kata sandi baru.</p></> : <div className="tabs" role="tablist">
            <button className={mode === 'masuk' ? 'on' : ''} onClick={() => { setMode('masuk'); setErr(''); setInfo('') }}>Masuk</button>
            <button className={mode === 'daftar' ? 'on' : ''} onClick={() => { setMode('daftar'); setErr(''); setInfo('') }}>Daftar</button>
          </div>}
          {mode !== 'lupa' && <><button className="btn gbtn block" onClick={google} disabled={busy} type="button"><GoogleIcon /> Lanjut dengan Google</button>
          <div className="sep">atau dengan email</div></>}
          {err && <div className="err" role="alert">{err}</div>}
          {info && <div className="ok">{info}</div>}
          <form onSubmit={submit}>
            <AnimatePresence initial={false}>
              {mode === 'daftar' && (
                <motion.div key="reg" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
                  <div className="field"><label>Nama lengkap</label><input className="input" required value={f.name} onChange={set('name')} autoComplete="name" /></div>
                  <div className="field"><label>Nomor telepon</label><input className="input" inputMode="tel" value={f.phone} onChange={set('phone')} /></div>
                  <div className="field"><label>Nama usaha (opsional)</label><input className="input" value={f.business} onChange={set('business')} /></div>
                </motion.div>
              )}
            </AnimatePresence>
            <div className="field"><label>Email</label><input className="input" type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></div>
            {mode !== 'lupa' && (<>
            <div className="field"><label>Kata sandi</label><PasswordInput minLength={mode === 'daftar' ? 8 : 1} value={f.password} onChange={set('password')} autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'} rules={mode === 'daftar'} /></div>
            {mode === 'masuk' && <button type="button" className="link-btn" onClick={() => { setMode('lupa'); setErr(''); setInfo('') }}>Lupa kata sandi?</button>}
            </>)}
            <button className="btn block" disabled={busy}>{busy ? 'Memproses…' : mode === 'masuk' ? 'Masuk' : mode === 'lupa' ? 'Kirim Tautan' : 'Buat Akun'}</button>
            {mode === 'lupa' && <button type="button" className="link-btn" style={{ display: 'block', margin: '12px auto 0' }} onClick={() => { setMode('masuk'); setErr(''); setInfo('') }}>← Kembali masuk</button>}
          </form>
          </>)}
          <div className="ig-auth">Ikuti kami di <InstagramLink variant="teks" /></div>
        </motion.div>
      </div>
    </>
  )
}
