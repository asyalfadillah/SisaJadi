import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Crown, Percent, Megaphone } from 'lucide-react'
import { supabase, rpc, toast, fmtDate } from '../supabase'
import { useAuth } from '../auth'
import Topbar from '../components/Topbar'
import { useLive, useIsRefresh } from '../live'

export const isPremium = (p) => !!p?.premium_until && new Date(p.premium_until) > new Date()

export default function Premium() {
  const { profile, refreshProfile } = useAuth()
  const [cfg, setCfg] = useState({ premium_price: 49000, fee_pct: 5, fee_pct_premium: 2 })
  const [months, setMonths] = useState(1)
  const [busy, setBusy] = useState(false)
  const tick = useLive(['sj_settings'])
  useEffect(() => { supabase.from('sj_settings').select('*').then(({ data }) => data && setCfg((c) => ({ ...c, ...Object.fromEntries(data.map((x) => [x.key, Number(x.value)])) }))) }, [tick])
  const on = isPremium(profile)
  const buy = async () => {
    setBusy(true)
    try { await rpc('sj_buy_premium', { p_months: months }); await refreshProfile(); toast('Premium aktif (simulasi)') } catch (e) { toast(e.message) }
    setBusy(false)
  }
  const perks = [[Percent, `Fee layanan turun dari ${cfg.fee_pct}% menjadi ${cfg.fee_pct_premium}%`], [Megaphone, 'Lencana Premium tampil di halaman detail sisa-mu']]
  return (
    <>
      <Topbar title="SisaJadi Premium" sub="Untuk penyedia dengan penjualan rutin" />
      <div className="dampak"><Crown size={28} /><b>Rp {(cfg.premium_price).toLocaleString('id-ID')}</b><div style={{ opacity: .9 }}>per bulan</div>
        {on && <div className="pills"><span>Aktif sampai {fmtDate(profile.premium_until)}</span></div>}</div>
      <div className="card" style={{ padding: 22, marginTop: 14, maxWidth: 560 }}>
        {perks.map(([I, t]) => <div key={t} className="kv" style={{ justifyContent: 'flex-start', gap: 12 }}><I size={18} color="#2E7D4F" /><span>{t}</span></div>)}
        <div className="field" style={{ marginTop: 16 }}><label>Durasi</label>
          <div className="rowflex">{[1, 3, 6, 12].map((m) => <button key={m} className={'sel-chip' + (months === m ? ' on' : '')} onClick={() => setMonths(m)}>{m} bulan</button>)}</div></div>
        <button className="btn block" disabled={busy} onClick={buy}>{on ? 'Perpanjang' : 'Aktifkan'} · Rp {(cfg.premium_price * months).toLocaleString('id-ID')}</button>
        <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>Pembayaran masih simulasi. Pembelian tercatat dan masuk ke laporan admin.</p>
        <Link to="/app/penyedia" className="btn sec block" style={{ marginTop: 10 }}>Kembali ke Beranda Penyedia</Link>
      </div>
    </>
  )
}
