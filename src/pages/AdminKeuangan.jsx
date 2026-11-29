import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { TrendingUp, TrendingDown, Wallet, Download, Trash2, Plus, ShieldCheck } from 'lucide-react'
import { toast, rupiah } from '../supabase'
import { adminSb as supabase, arpc as rpc, useAdminAuth as useAuth, AdminAuthProvider } from '../adminClient'
import { Bg, Logo, Spinner } from '../components/ui'
import { useIdleLogout } from '../idle'
import Turnstile from '../components/Turnstile'
import PasswordInput from '../components/PasswordInput'
import Admin from './Admin'
import { useLive } from '../live'

const CATS = ['Server & Hosting', 'Domain', 'Email & Notifikasi', 'Payment Gateway', 'Kurir', 'Pemasaran', 'Gaji & Tim', 'Lainnya']
const ymd = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const today = () => new Date()
const PERIODS = {
  bulan: ['Bulan ini', () => [ymd(new Date(today().getFullYear(), today().getMonth(), 1)), ymd(today())]],
  d30: ['30 hari', () => [ymd(new Date(Date.now() - 29 * 864e5)), ymd(today())]],
  m3: ['3 bulan', () => [ymd(new Date(today().getFullYear(), today().getMonth() - 2, 1)), ymd(today())]],
  tahun: ['Tahun ini', () => [ymd(new Date(today().getFullYear(), 0, 1)), ymd(today())]],
}
const bln = (m) => new Date(m + '-01T00:00:00').toLocaleDateString('id-ID', { month: 'short', year: '2-digit' })

function AdminLogin({ onDone }) {
  const [f, setF] = useState({ email: '', password: '' })
  const [token, setToken] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const ts = useRef(null)
  const submit = async (e) => {
    e.preventDefault(); if (!token) return
    setErr(''); setBusy(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email.trim(), password: f.password, options: { captchaToken: token } })
      if (error) throw error
      const { data: ok } = await supabase.rpc('sj_is_admin')
      if (!ok) { await supabase.auth.signOut({ scope: 'local' }); throw new Error('NOT_ADMIN') }
      onDone?.()
    } catch (e2) {
      const m = e2?.message || ''
      setErr(m === 'NOT_ADMIN' ? 'Akun ini tidak memiliki akses admin.' : /Invalid login/i.test(m) ? 'Email atau kata sandi salah.' : /captcha/i.test(m) ? 'Verifikasi keamanan gagal. Coba lagi.' : 'Gagal masuk. Coba lagi.')
      ts.current?.reset()
    } finally { setBusy(false) }
  }
  return (
    <div className="adm-login">
      <form className="adm-box" onSubmit={submit}>
        <div className="adm-ico"><ShieldCheck size={30} /></div>
        <h1>Admin SisaJadi</h1>
        <p>Khusus pengelola. Masuk dengan akun admin.</p>
        {err && <div className="err" role="alert">{err}</div>}
        <div className="field"><label>Email admin</label><input className="input" type="email" required autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div className="field"><label>Kata sandi</label><PasswordInput autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
        <div className="ts-wrap"><Turnstile ref={ts} onToken={setToken} onError={() => setErr('Verifikasi Cloudflare gagal dimuat. Muat ulang halaman.')} /></div>
        <button className="btn block" disabled={busy || !token}>{busy ? 'Memproses…' : 'Masuk'}</button>
      </form>
    </div>
  )
}

function AdminPage() {
  const { user, profile, isAdmin, loading, signOut } = useAuth()
  useIdleLogout(!!user, () => signOut(), 'sj-admin-last-active')
  const [view, setView] = useState('keuangan')
  const [per, setPer] = useState('bulan')
  const [range, setRange] = useState(PERIODS.bulan[1]())
  const [f, setF] = useState(null)
  const [exps, setExps] = useState([])
  const [form, setForm] = useState({ spent_on: ymd(new Date()), category: CATS[0], note: '', amount: '' })
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const [from, to] = range
    try { setF(await rpc('sj_admin_finance', { p_from: from, p_to: to })) } catch (e) { toast(e.message) }
    const { data } = await supabase.from('sj_expenses').select('*').gte('spent_on', from).lte('spent_on', to).order('spent_on', { ascending: false }).order('id', { ascending: false })
    setExps(data || [])
  }, [range])
  const tick = useLive(['sj_payments', 'sj_purchases', 'sj_withdrawals', 'sj_expenses', 'sj_profiles'], supabase)
  useEffect(() => { if (isAdmin) load() }, [isAdmin, load, tick])

  const pick = (k) => { setPer(k); setRange(PERIODS[k][1]()) }
  const addExp = async (e) => {
    e.preventDefault(); setBusy(true)
    const { error } = await supabase.from('sj_expenses').insert({ spent_on: form.spent_on, category: form.category, note: form.note || null, amount: Number(form.amount) })
    setBusy(false)
    if (error) return toast(error.message)
    toast('Pengeluaran dicatat'); setForm({ ...form, note: '', amount: '' }); load()
  }
  const del = async (id) => { if (!confirm('Hapus catatan pengeluaran ini?')) return; const { error } = await supabase.from('sj_expenses').delete().eq('id', id); if (error) return toast(error.message); load() }
  const csv = () => {
    if (!f) return
    const rows = [['Laporan SisaJadi', f.from + ' s/d ' + f.to], [], ['Pemasukan', 'Rupiah'], ['Fee layanan (dicairkan)', f.fee_released], ['Premium', f.premium], ['Listing unggulan', f.featured], ['Biaya penarikan', f.withdraw_fee], ['Total pemasukan', f.income], [], ['Pengeluaran operasional', 'Rupiah'], ...(f.expense_by_category || []).map((x) => [x.category, x.amount]), ['Total pengeluaran', f.expenses], [], ['Laba / (Rugi)', f.profit], [], ['Tanggal', 'Kategori', 'Catatan', 'Jumlah'], ...exps.map((x) => [x.spent_on, x.category, (x.note || '').replace(/"/g, '""'), x.amount])]
    const text = rows.map((r) => r.map((c) => `"${String(c ?? '')}"`).join(',')).join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv' })); a.download = `keuangan-sisajadi-${f.from}_${f.to}.csv`; a.click()
  }
  const maxS = useMemo(() => Math.max(1, ...((f?.series || []).flatMap((s) => [s.income, s.expense]))), [f])

  if (loading || (user && !profile)) return <Spinner />
  if (!user || !isAdmin) return <AdminLogin />

  const profit = f?.profit ?? 0
  return (
    <>
      <Bg />
      <div className="fin">
        <header className="fin-head">
          <Logo size={20} />
          <div className="fin-actions">
            <button className="btn sm sec" onClick={signOut}>Keluar</button>
          </div>
        </header>
        <div className="tabs" style={{ margin: '14px 0 0', maxWidth: 360 }}>
          <button className={view === 'keuangan' ? 'on' : ''} onClick={() => setView('keuangan')}>Keuangan</button>
          <button className={view === 'kelola' ? 'on' : ''} onClick={() => setView('kelola')}>Kelola</button>
        </div>
        {view === 'kelola' ? <div style={{ marginTop: 14 }}><Admin embedded /></div> : <>
        <h1 style={{ margin: '14px 0 4px' }}>Keuangan & Operasional</h1>
        <p className="muted" style={{ marginBottom: 14 }}>Ringkasan pemasukan platform, pengeluaran operasional, dan laba. Pembayaran dan penarikan masih simulasi.</p>

        <div className="fin-bar">
          <div className="tabs admin-tabs" style={{ marginBottom: 0 }}>{Object.entries(PERIODS).map(([k, [t]]) => <button key={k} className={per === k ? 'on' : ''} onClick={() => pick(k)}>{t}</button>)}</div>
          <div className="fin-range">
            <input className="input" type="date" value={range[0]} max={range[1]} onChange={(e) => { setPer('x'); setRange([e.target.value, range[1]]) }} />
            <span className="muted">s/d</span>
            <input className="input" type="date" value={range[1]} min={range[0]} onChange={(e) => { setPer('x'); setRange([range[0], e.target.value]) }} />
            <button className="btn sm sec" onClick={csv}><Download size={16} /> CSV</button>
          </div>
        </div>

        {!f ? <Spinner /> : (
          <>
            <div className="grid g3" style={{ marginBottom: 16 }}>
              <div className="card stat"><TrendingUp size={22} color="#2E7D4F" /><b style={{ fontSize: 24 }}>{rupiah(f.income)}</b><span>Pemasukan platform</span></div>
              <div className="card stat"><TrendingDown size={22} color="#c0392b" /><b style={{ fontSize: 24 }}>{rupiah(f.expenses)}</b><span>Pengeluaran operasional</span></div>
              <div className="card stat" style={{ background: profit >= 0 ? '#E3F1E6' : '#fdecea' }}><Wallet size={22} /><b style={{ fontSize: 24, color: profit >= 0 ? '#2E7D4F' : '#c0392b' }}>{profit < 0 ? '− ' : ''}{rupiah(Math.abs(profit))}</b><span>{profit >= 0 ? 'Laba bersih' : 'Rugi bersih'}</span></div>
            </div>

            <div className="grid g2" style={{ alignItems: 'start' }}>
              <div className="card" style={{ padding: 20 }}>
                <b>Rincian pemasukan</b>
                {[['Fee layanan (pesanan selesai/dicairkan)', f.fee_released], ['Paket Premium', f.premium], ['Listing unggulan (iklan)', f.featured], ['Biaya penarikan dana', f.withdraw_fee]].map(([t, v]) => <div key={t} className="kv"><span className="muted">{t}</span><b>{rupiah(v)}</b></div>)}
                <div className="kv"><b>Total pemasukan</b><b style={{ color: 'var(--green)' }}>{rupiah(f.income)}</b></div>
                {f.fee_held > 0 && <p className="muted" style={{ fontSize: 14, marginTop: 6 }}>Fee {rupiah(f.fee_held)} masih tertahan (pesanan belum dikonfirmasi) dan belum dihitung sebagai pemasukan.</p>}
              </div>
              <div className="card" style={{ padding: 20 }}>
                <b>Pengeluaran per kategori</b>
                {(f.expense_by_category || []).length === 0 ? <p className="muted" style={{ marginTop: 8 }}>Belum ada pengeluaran di periode ini.</p> : f.expense_by_category.map((x) => (
                  <div key={x.category} style={{ marginTop: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}><span>{x.category}</span><b>{rupiah(x.amount)}</b></div>
                    <div className="bar"><i style={{ width: Math.max(4, (x.amount / f.expenses) * 100) + '%' }} /></div>
                  </div>))}
              </div>
            </div>

            <div className="card" style={{ padding: 20, marginTop: 16 }}>
              <b>6 bulan terakhir</b>
              <div className="fin-chart">
                {f.series.map((s) => (
                  <div key={s.month} className="col">
                    <div className="bars"><i className="inc" style={{ height: (s.income / maxS) * 100 + '%' }} title={'Pemasukan ' + rupiah(s.income)} /><i className="exp" style={{ height: (s.expense / maxS) * 100 + '%' }} title={'Pengeluaran ' + rupiah(s.expense)} /></div>
                    <span>{bln(s.month)}</span>
                  </div>))}
              </div>
              <div className="muted" style={{ fontSize: 14, display: 'flex', gap: 16, marginTop: 8 }}><span><i className="dot inc" /> Pemasukan</span><span><i className="dot exp" /> Pengeluaran</span></div>
            </div>

            <div className="sect"><h2>Operasional</h2></div>
            <div className="grid g4" style={{ marginBottom: 16 }}>
              {[['Nilai transaksi (GMV)', rupiah(f.gmv)], ['Pesanan dibayar', f.orders], ['Refund', f.refunds], ['Dana ditahan', rupiah(f.held_total)], ['Ongkir diteruskan ke kurir', rupiah(f.courier_passthrough)], ['Penarikan menunggu', rupiah(f.withdraw_pending)], ['Total pengguna', f.users], ['Pengguna baru', f.new_users]].map(([t, v]) => <div key={t} className="card stat"><b style={{ fontSize: 20 }}>{v}</b><span>{t}</span></div>)}
            </div>

            <div className="sect"><h2>Catat pengeluaran</h2></div>
            <form className="card fin-form" onSubmit={addExp}>
              <div className="field"><label>Tanggal</label><input className="input" type="date" required value={form.spent_on} onChange={(e) => setForm({ ...form, spent_on: e.target.value })} /></div>
              <div className="field"><label>Kategori</label><select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div className="field"><label>Jumlah (Rp)</label><input className="input" type="number" min="1" required inputMode="numeric" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div>
              <div className="field"><label>Catatan</label><input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Contoh: langganan Vercel Pro" /></div>
              <button className="btn" disabled={busy}><Plus size={16} /> Simpan</button>
            </form>
            {exps.length === 0 ? <div className="card empty" style={{ marginTop: 12 }}>Belum ada catatan pengeluaran di periode ini.</div> : exps.map((x) => (
              <div key={x.id} className="card list-item" style={{ marginTop: 10 }}>
                <div><b>{rupiah(x.amount)}</b> <span className="tag">{x.category}</span><div className="muted" style={{ fontSize: 14 }}>{x.spent_on}{x.note ? ' · ' + x.note : ''}</div></div>
                <button className="btn sm danger" onClick={() => del(x.id)} aria-label="Hapus"><Trash2 size={16} /></button>
              </div>))}
          </>
        )}
        </>}
      </div>
    </>
  )
}

export default function AdminKeuangan() {
  return <AdminAuthProvider><AdminPage /></AdminAuthProvider>
}
