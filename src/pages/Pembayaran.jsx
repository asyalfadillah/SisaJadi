import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CreditCard, Wallet, QrCode, Landmark, Smartphone, CheckCircle2, Truck } from 'lucide-react'
import { supabase, rpc, toast, rupiah, fmtDate, dist, num, ringkasVoucher } from '../supabase'
import { useGeo } from '../geo'
import { useAuth } from '../auth'
import Topbar from '../components/Topbar'
import { Spinner, Empty, SuccessCard, Seg, Stars } from '../components/ui'
import { useLive } from '../live'
import { batalkanPesanan, batasBayar } from './UbahPesanan'

const METHODS = [['QRIS', QrCode], ['Virtual Account', Landmark], ['E-Wallet', Smartphone], ['Transfer Bank', CreditCard]]
const Row = ({ a, b, bold }) => <div className="kv"><span className={bold ? '' : 'muted'}>{a}</span><b style={bold ? { fontSize: 18, color: 'var(--green)' } : null}>{b}</b></div>

export function Checkout() {
  const { requestId } = useParams()
  const nav = useNavigate()
  const { pos, ask, err } = useGeo(true)
  const [req, setReq] = useState(null)
  const [q, setQ] = useState(null)
  const [method, setMethod] = useState('QRIS')
  const [busy, setBusy] = useState(false)
  const [vs, setVs] = useState([])
  const [vid, setVid] = useState(null)

  useEffect(() => {
    supabase.from('sj_redemptions').select('id,code,expires_at,v_kind,v_value,v_max,v_min,sj_rewards(title)').eq('status', 'aktif').not('v_kind', 'is', null).gt('expires_at', new Date().toISOString()).order('expires_at').then(({ data }) => setVs(data || []))
  }, [])
  useEffect(() => {
    supabase.from('sj_requests').select('*, sj_listings(title,lat,lng,owner_name)').eq('id', requestId).maybeSingle().then(({ data }) => setReq(data || false))
  }, [requestId])
  useEffect(() => { if (req) rpc('sj_quote', { p_request: Number(requestId), p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null, p_voucher: vid }).then(setQ).catch((e) => toast(e.message)) }, [req, pos, requestId, vid])

  if (req === null) return <Spinner />
  if (!req || req.status !== 'diterima') return <Empty title={req && req.status === 'dibatalkan' ? 'Pesanan dibatalkan' : 'Belum bisa dibayar'} text={req && req.status === 'dibatalkan' ? 'Pesanan ini sudah dibatalkan, jadi tidak perlu dibayar.' : 'Pembayaran tersedia setelah penyedia menerima request.'}><Link className="btn sm" to="/app/permintaan">Kembali</Link></Empty>
  if (req.req_type !== 'Jual' && req.method !== 'Kurir') return <Empty title="Tidak perlu pembayaran" text="Barter dan donasi ambil sendiri tidak ada tagihan. Setelah barang diserahkan, tekan konfirmasi serah terima di halaman Permintaan." />
  const pay = async () => {
    setBusy(true)
    try { const id = await rpc('sj_pay', { p_request: Number(requestId), p_method: method, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null, p_voucher: vid }); nav('/app/pembayaran/' + id, { replace: true, state: { fresh: true } }) }
    catch (e) { toast(e.message); setBusy(false) }
  }
  const kurir = req.method === 'Kurir'
  return (
    <>
      <Topbar title="Pembayaran" sub={req.sj_listings?.title} />
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card" style={{ padding: 22 }}>
          <b>Rincian biaya</b>
          {q ? <>
            <Row a={`Harga sisa (${req.qty ?? ''})`} b={rupiah(q.item_total)} />
            {kurir && <Row a={`Ongkir ${q.courier || ''} (~${q.distance_km} km)`} b={rupiah(q.courier_fee)} />}
            {kurir && q.eta && <Row a="Estimasi tiba" b={q.eta} />}
            {!kurir && <Row a="Pengambilan" b="Ambil sendiri · Gratis" />}
            {q.discount > 0 && <Row a="Voucher" b={'- ' + rupiah(q.discount)} />}
            <Row a="Total bayar" b={rupiah(q.total)} bold />
            <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>Fee layanan {q.fee_pct}% dipotong dari penyedia, bukan dari kamu.</div>
            {req.req_type === 'Jual' && req.accepted_at && <div className="err" style={{ marginTop: 10 }}>Bayar sebelum <b>{batasBayar(req.accepted_at)}</b>. Lewat dari itu pesanan dibatalkan otomatis dan stok dikembalikan.</div>}
          </> : <Spinner />}
          {kurir && q?.estimated && <div className="err" style={{ marginTop: 12 }}>Lokasimu belum diketahui, jarak diperkirakan 10 km. {err || ''} <button type="button" className="btn sm sec" style={{ marginTop: 8 }} onClick={ask}>Aktifkan lokasi</button></div>}
          {kurir && q && !q.estimated && <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>Jarak dihitung server dari lokasi penjual ke lokasimu.</div>}
        </div>
        <div className="card" style={{ padding: 22 }}>
          {vs.length > 0 && <>
            <b>Voucher</b>
            <div style={{ display: 'grid', gap: 8, margin: '10px 0 18px' }}>
              {vs.map((x) => <button key={x.id} type="button" className={'sel-chip' + (vid === x.id ? ' on' : '')} style={{ textAlign: 'left', padding: '10px 14px', height: 'auto', borderRadius: 14 }} onClick={() => setVid(vid === x.id ? null : x.id)}>
                <b style={{ display: 'block' }}>{x.sj_rewards?.title}</b><span style={{ fontSize: 13, opacity: .85 }}>{ringkasVoucher(x)}</span></button>)}
            </div>
            {q?.voucher_msg && <div className="err" style={{ marginTop: -8, marginBottom: 14 }}>{q.voucher_msg}</div>}
          </>}
          <b>Metode pembayaran</b>
          <div style={{ display: 'grid', gap: 10, margin: '12px 0 16px' }}>
            {METHODS.map(([m, I]) => <button key={m} type="button" className={'sel-chip' + (method === m ? ' on' : '')} style={{ display: 'flex', gap: 10, alignItems: 'center', height: 52, textAlign: 'left' }} onClick={() => setMethod(m)}><I size={20} />{m}</button>)}
          </div>
          <button className="btn block" disabled={busy || !q || (vid && !(q.discount > 0))} onClick={pay}>{busy ? 'Memproses…' : 'Bayar ' + (q ? rupiah(q.total) : '')}</button>
          <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>Mode simulasi: tidak ada uang sungguhan yang dipindahkan. Dana ditahan platform sampai pesanan selesai.</p>
          {req.req_type === 'Jual' && <div style={{ display: 'flex', gap: 10, marginTop: 12 }}><Link className="btn sec sm" to={'/app/ubah-pesanan/' + requestId}>Ubah pesanan</Link><button type="button" className="btn danger sm" disabled={busy} onClick={async () => { if (await batalkanPesanan(requestId)) nav('/app/permintaan?tab=keluar', { replace: true }) }}>Batalkan pesanan</button></div>}
        </div>
      </div>
    </>
  )
}

export function usePayments() {
  const [rows, setRows] = useState(null)
  const tick = useLive(['sj_payments', 'sj_pickups'])
  const load = () => supabase.rpc('sj_auto_release').then(() => {}, () => {}).then(() => supabase.from('sj_payments').select('*, sj_requests(listing_id, method, sj_listings(title))').order('paid_at', { ascending: false })).then(({ data }) => setRows(data || []))
  useEffect(() => { load() }, [tick])
  return [rows, load]
}
const ST = { dibayar: ['Dana ditahan', '#F7E7A6', '#7A5700'], dicairkan: ['Selesai', '#E3F1E6', '#2E7D4F'], dibatalkan: ['Dibatalkan', '#FBE3D6', '#A24A24'] }
const Status = ({ s }) => <span className="tag" style={{ background: ST[s][1], color: ST[s][2] }}>{ST[s][0]}</span>

export function DaftarPembayaran() {
  const [rows] = usePayments()
  const { user } = useAuth()
  const mine = (rows || []).filter((p) => p.payer_id === user?.id)
  return (
    <>
      <Topbar title="Pembayaran Saya" sub="Riwayat pembayaran sebagai pembeli" back={false} />
      {rows === null ? <Spinner /> : mine.length === 0 ? <Empty icon={Wallet} title="Belum ada pembayaran" text="Bayar request yang sudah diterima dari menu Permintaan."><Link className="btn sm" to="/app/permintaan">Lihat Permintaan</Link></Empty> :
        mine.map((p) => <Link key={p.id} to={'/app/pembayaran/' + p.id} className="card list-item"><div><b>{p.sj_requests?.sj_listings?.title}</b><div className="muted" style={{ fontSize: 14 }}>{p.code} · {fmtDate(p.paid_at)}</div></div><div style={{ textAlign: 'right' }}><b>{rupiah(p.total)}</b><div><Status s={p.status} /></div></div></Link>)}
    </>
  )
}

export function DetailPembayaran() {
  const { id } = useParams()
  const { user } = useAuth()
  const [p, setP] = useState(null)
  const [pk, setPk] = useState(null)
  const [rv, setRv] = useState(null)
  const [stars, setStars] = useState(5)
  const [cm, setCm] = useState('')
  const tick = useLive(['sj_payments', 'sj_pickups', 'sj_reviews'])
  const load = () => supabase.from('sj_payments').select('*, sj_requests(id, method, sj_listings(title))').eq('id', id).maybeSingle().then(async ({ data }) => {
    setP(data || false)
    if (data) { const { data: k } = await supabase.from('sj_pickups').select('id,status').eq('request_id', data.request_id).maybeSingle(); setPk(k); const { data: r } = await supabase.from('sj_reviews').select('*').eq('request_id', data.request_id).maybeSingle(); setRv(r || false) }
  })
  useEffect(() => { load() }, [id, tick])
  if (p === null) return <Spinner />
  if (!p) return <Empty title="Pembayaran tidak ditemukan" />
  const buyer = p.payer_id === user.id
  const canRelease = buyer && p.status === 'dibayar' && (!pk || pk.status === 'selesai')
  const sendReview = async () => { try { await rpc('sj_add_review', { p_request: p.request_id, p_rating: stars, p_comment: cm }); toast('Terima kasih atas ulasanmu'); load() } catch (e) { toast(e.message) } }
  const release = async () => { try { await rpc('sj_release_payment', { p_id: p.id }); toast('Terima kasih! Dana diteruskan ke penyedia.'); load() } catch (e) { toast(e.message) } }
  return (
    <>
      <Topbar title="Detail Pembayaran" sub={p.code} />
      <div className="card" style={{ padding: 22, maxWidth: 560 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}><CheckCircle2 color="#2E7D4F" /><b>{p.sj_requests?.sj_listings?.title}</b><Status s={p.status} /></div>
        <Row a="Metode" b={p.method} /><Row a="Tanggal" b={fmtDate(p.paid_at, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })} />
        <Row a="Harga sisa" b={rupiah(p.item_total)} />
        {p.courier_fee > 0 && <Row a="Biaya kurir" b={rupiah(p.courier_fee)} />}
        {buyer && p.discount > 0 && <Row a="Voucher" b={'- ' + rupiah(p.discount)} />}
        {!buyer && <Row a={`Fee layanan`} b={'- ' + rupiah(p.platform_fee)} />}
        <Row a={buyer ? 'Total dibayar' : 'Diterima penyedia'} b={rupiah(buyer ? p.total : p.item_total - p.platform_fee)} bold />
        {buyer && p.sj_requests?.method === 'Kurir' && (pk && <Link className="btn sec block" style={{ marginTop: 14 }} to={'/app/pickup/' + pk.id}><Truck size={18} />Lacak Pengiriman</Link>)}
        {canRelease && <button className="btn block" style={{ marginTop: 14 }} onClick={release}>Pesanan Sudah Diterima</button>}
        {buyer && p.status === 'dicairkan' && rv === false && (
          <div className="card" style={{ padding: 16, marginTop: 14, background: 'var(--mint)', boxShadow: 'none' }}>
            <b>Beri ulasan penjual</b><div style={{ margin: '8px 0' }}><Stars value={stars} size={30} onChange={setStars} /></div>
            <textarea className="input" rows={2} maxLength={300} placeholder="Ceritakan pengalamanmu (opsional)" value={cm} onChange={(e) => setCm(e.target.value)} />
            <button className="btn block" style={{ marginTop: 8 }} onClick={sendReview}>Kirim ulasan</button></div>)}
        {buyer && rv && <div className="muted" style={{ marginTop: 14, fontSize: 14 }}>Ulasanmu: <Stars value={rv.rating} size={14} /> {rv.comment}</div>}
        {buyer && p.status === 'dibayar' && !canRelease && <p className="muted" style={{ fontSize: 14, marginTop: 12 }}>Tombol konfirmasi aktif setelah pickup selesai.</p>}
      </div>
    </>
  )
}

export function Dompet() {
  const [rows] = usePayments()
  const { user, profile, refreshProfile } = useAuth()
  const [w, setW] = useState(null)
  const [wds, setWds] = useState([])
  const [bank, setBank] = useState({ bank_name: '', bank_account: '', bank_holder: '' })
  const [amt, setAmt] = useState('')
  const [busy, setBusy] = useState(false)
  const [wq, setWq] = useState(null)
  const tick = useLive(['sj_payments', 'sj_withdrawals', 'sj_profiles'])
  useEffect(() => { const n = Number(amt); if (!n) { setWq(null); return } const t = setTimeout(() => rpc('sj_withdraw_quote', { p_amount: n }).then(setWq).catch(() => setWq(null)), 250); return () => clearTimeout(t) }, [amt, profile])
  const load = () => { supabase.rpc('sj_auto_release').then(() => rpc('sj_wallet'), () => rpc('sj_wallet')).then(setW).catch(() => {}); supabase.from('sj_withdrawals').select('*').order('created_at', { ascending: false }).limit(20).then(({ data }) => setWds(data || [])) }
  useEffect(() => { load() }, [tick])
  const ubahBank = useRef(false) // sudah diketik pengguna: jangan timpa dari data server
  useEffect(() => { if (profile && !ubahBank.current) setBank({ bank_name: profile.bank_name || '', bank_account: profile.bank_account || '', bank_holder: profile.bank_holder || '' }) }, [profile])
  const mine = (rows || []).filter((p) => p.payee_id === user.id)
  const net = (p) => p.item_total - p.platform_fee
  const money = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID')
  const saveBank = async (e) => {
    e.preventDefault()
    const { error } = await supabase.from('sj_profiles').update(bank).eq('id', user.id)
    if (error) return toast(error.message)
    ubahBank.current = false; await refreshProfile(); toast('Rekening disimpan')
  }
  const withdraw = async () => {
    setBusy(true)
    try { const id = await rpc('sj_request_withdraw', { p_amount: Number(amt) }); const { data: row } = await supabase.from('sj_withdrawals').select('auto').eq('id', id).maybeSingle(); toast((row?.auto ? 'Penarikan berhasil dikirim otomatis' : 'Penarikan diajukan, menunggu admin') + (wq ? ', diterima ' + money(wq.net) : '')); setAmt(''); load() } catch (e) { toast(e.message) }
    setBusy(false)
  }
  const hasBank = bank.bank_name && bank.bank_account && bank.bank_holder
  return (
    <>
      <Topbar title="Dompet Penyedia" sub="Pendapatan dari penjualan sisa" back={false} />
      <div className="grid g2">
        <div className="dampak"><Wallet size={26} /><b>{money(w?.available)}</b><div style={{ opacity: .9 }}>Saldo tersedia</div></div>
        <div className="card stat"><b style={{ fontSize: 22 }}>{money(w?.held)}</b><span>Dana ditahan (menunggu pesanan selesai)</span></div>
      </div>
      <div className="grid g2" style={{ marginTop: 16, alignItems: 'start' }}>
        <div className="card" style={{ padding: 20 }}>
          <b>Tarik saldo</b>
          <div className="field" style={{ marginTop: 10 }}><label>Jumlah (min. {money(w?.min)})</label><input className="input" type="number" inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="Contoh 50000" /></div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn sm sec" onClick={() => setAmt(String(Math.floor(w?.available || 0)))}>Semua saldo</button>
            <button className="btn block" style={{ flex: '1 1 160px' }} disabled={busy || !hasBank || !Number(amt)} onClick={withdraw}>Tarik ke rekening</button></div>
          {wq && Number(amt) > 0 && (
            <div className="calc" style={{ marginTop: 12 }}>
              <div className="kv"><span className="muted">Jumlah ditarik dari saldo</span><b>{money(wq.amount)}</b></div>
              <div className="kv"><span className="muted">Biaya transfer ({wq.kind})</span><b>− {money(wq.fee)}</b></div>
              <div className="kv" style={{ borderTop: '1px dashed var(--line, #cfe0d3)', paddingTop: 8 }}><b>Diterima di rekening</b><b style={{ color: 'var(--green)' }}>{money(wq.net)}</b></div>
              {wq.amount > (w?.available || 0) && <p style={{ color: '#c0392b', fontSize: 14, marginTop: 6 }}>Melebihi saldo tersedia.</p>}
            </div>)}
          {!hasBank && <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Lengkapi data rekening bank dulu (kolom Rekening bank).</p>}
          <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>Penarikan sampai Rp100.000 (maks. Rp200.000 per hari) langsung diproses otomatis. Jumlah lebih besar menunggu persetujuan admin. Simulasi: tidak ada uang sungguhan yang dikirim.</p>
        </div>
        <form className="card" style={{ padding: 20 }} onSubmit={saveBank}>
          <b>Rekening bank</b>
          <div className="field" style={{ marginTop: 10 }}><label>Nama bank / e-wallet</label><input className="input" required value={bank.bank_name} onChange={(e) => { ubahBank.current = true; setBank({ ...bank, bank_name: e.target.value }) }} placeholder="BCA, BRI, DANA…" /></div>
          <div className="field"><label>Nomor rekening</label><input className="input" required inputMode="numeric" value={bank.bank_account} onChange={(e) => { ubahBank.current = true; setBank({ ...bank, bank_account: e.target.value }) }} /></div>
          <div className="field"><label>Atas nama</label><input className="input" required value={bank.bank_holder} onChange={(e) => { ubahBank.current = true; setBank({ ...bank, bank_holder: e.target.value }) }} /></div>
          <button className="btn sec block">Simpan rekening</button>
        </form>
      </div>
      <div className="sect"><h2>Riwayat Penarikan</h2></div>
      {wds.length === 0 ? <div className="card empty">Belum ada penarikan.</div> : wds.map((x) => <div key={x.id} className="card list-item"><div><b>{money(x.net ?? x.amount)}</b> <span className="muted" style={{ fontSize: 14 }}>({money(x.amount)} − biaya {money(x.fee || 0)})</span><div className="muted" style={{ fontSize: 14 }}>{x.bank_name} · {x.bank_account} · {fmtDate(x.created_at)}</div></div><span className="tag" title={x.auto ? 'Diproses otomatis' : undefined} style={x.status === 'ditolak' ? { background: '#FBE3D6', color: '#A24A24' } : null}>{x.auto && x.status === 'selesai' ? 'selesai (otomatis)' : x.status}</span></div>)}
      <div className="sect"><h2>Pendapatan</h2></div>
      {rows === null ? <Spinner /> : mine.length === 0 ? <Empty icon={Wallet} title="Belum ada pendapatan" /> : mine.map((p) => (
        <Link key={p.id} to={'/app/pembayaran/' + p.id} className="card list-item"><div><b>{p.sj_requests?.sj_listings?.title}</b><div className="muted" style={{ fontSize: 14 }}>{p.code} · fee {rupiah(p.platform_fee)}</div></div><div style={{ textAlign: 'right' }}><b>{rupiah(net(p))}</b><div><Status s={p.status} /></div></div></Link>))}
    </>
  )
}
