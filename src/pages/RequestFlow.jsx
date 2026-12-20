import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, MessageCircle } from 'lucide-react'
import { supabase, rupiah, rpc, toast, dist } from '../supabase'
import { useGeo, alamatDariLokasi } from '../geo'
import { useAuth } from '../auth'
import Topbar from '../components/Topbar'
import { Seg, Spinner, SuccessCard } from '../components/ui'
import { Thumb } from '../components/ListingCard'

function useListing(id) {
  const [l, setL] = useState(undefined)
  useEffect(() => { supabase.from('sj_listings').select('*').eq('id', id).maybeSingle().then(({ data }) => setL(data || null)) }, [id])
  return l
}

const totalOf = (l, qty, type) => (type === 'Jual' ? Math.round(qty * l.price) : 0)

export function RequestSisa() {
  const { id } = useParams()
  const loc = useLocation()
  const direct = !!loc.state?.direct
  const nav = useNavigate()
  const { user } = useAuth()
  const l = useListing(id)
  const [qtyRaw, setQtyRaw] = useState(null)
  const [type, setType] = useState(null)
  const [note, setNote] = useState('')
  if (l === undefined) return <Spinner />
  if (!l) return <Navigate to="/app/jelajahi" replace />
  if (l.owner_id === user.id) return <Navigate to={'/app/listing/' + l.id} replace />
  const t = direct ? 'Jual' : (type || l.mode)
  const stock = Math.max(0, +l.quantity || 0)
  const step = Math.min(l.unit === 'kg' ? 0.5 : 1, stock || 1)
  const r2 = (n) => Math.round(n * 100) / 100
  const qty = Math.min(stock, Math.max(r2(qtyRaw ?? Math.min(1, stock)), 0))
  const setQty = (n) => setQtyRaw(Math.min(stock, Math.max(0, r2(+n || 0))))
  const total = totalOf(l, qty, t)
  const go = (e) => {
    e.preventDefault()
    if (!(qty > 0)) return
    nav('/app/sisa/' + l.id + (t === 'Barter' ? '/barter' : '/konfirmasi'), { state: { qty, type: t, note, direct } })
  }
  return (
    <>
      <Topbar title={direct ? 'Beli Sekarang' : 'Ajukan Request'} sub={l.title} />
      <form className="card" style={{ padding: 24, maxWidth: 560 }} onSubmit={go}>
        <div className="field"><label>Jumlah ({l.unit})</label>
          <div className="stepper">
            <button type="button" onClick={() => setQty(Math.max(step, qty - step))} aria-label="Kurangi">−</button>
            <input className="input" type="number" inputMode="decimal" min={0} max={stock} step="any" value={qtyRaw === null ? qty : qtyRaw} onChange={(e) => setQtyRaw(e.target.value === '' ? '' : Math.min(stock, Math.max(0, +e.target.value)))} onBlur={() => setQty(qty || Math.min(step, stock))} aria-label="Jumlah" style={{ width: 90, textAlign: 'center', fontWeight: 700, padding: '8px 6px' }} />
            <button type="button" onClick={() => setQty(Math.min(stock, qty + step))} aria-label="Tambah">+</button>
            <button type="button" className="chip" style={{ width: 'auto', height: 'auto', borderRadius: 20, fontSize: 14, padding: '7px 14px' }} onClick={() => setQty(stock)}>Semua</button>
            <span className="muted" style={{ fontSize: 13 }}>maks {stock} {l.unit}</span>
          </div></div>
        {!direct && <div className="field"><label>Tipe transaksi</label><Seg value={t} onChange={setType} options={['Jual', 'Barter', 'Donasi']} style={{ margin: 0 }} /></div>}
        <div className="field"><label>Catatan untuk penjual</label><textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan untuk penjual…" /></div>
        <div className="card" style={{ padding: 16, background: 'var(--mint)', boxShadow: 'none', marginBottom: 18 }}>
          <b>Detail Transaksi</b>
          <div className="muted" style={{ marginTop: 4 }}>{qty} {l.unit} - {t}{t === 'Jual' ? ' - ' + rupiah(total) : ''}</div>
        </div>
        <button className="btn block" disabled={!(qty > 0)}>{direct ? 'Lanjut' : t === 'Barter' ? 'Lanjut ke Penawaran' : 'Kirim Request'}</button>
      </form>
    </>
  )
}

export function KonfirmasiRequest() {
  const { id } = useParams()
  const { state } = useLocation()
  const nav = useNavigate()
  const { user, profile } = useAuth()
  const l = useListing(id)
  const { pos, ask, err } = useGeo(false)
  const [lokBusy, setLokBusy] = useState(false)
  const pakaiLokasi = async () => {
    if (lokBusy) return
    setLokBusy(true)
    const p = await ask()
    const a = p && await alamatDariLokasi(p.lat, p.lng)
    setLokBusy(false)
    if (a) { setAddress(a.alamat); toast('Alamat terisi dari lokasimu. Lengkapi patokan bila perlu.') }
    else if (p) toast('Lokasi didapat, tapi alamat belum bisa terisi otomatis. Ketik manual ya.')
  }
  const [method, setMethod] = useState('Ambil sendiri')
  const [address, setAddress] = useState(profile?.address || '')
  const [cfg, setCfg] = useState({ fee_pct: 5 })
  const [couriers, setCouriers] = useState([])
  const [cc, setCc] = useState('gosend')
  const [ok, setOk] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => { supabase.from('sj_couriers').select('*').eq('active', true).order('sort').then(({ data }) => { setCouriers(data || []); if (data?.[0]) setCc(data[0].code) }) }, [])
  useEffect(() => { supabase.from('sj_settings').select('*').then(({ data }) => data && setCfg(Object.fromEntries(data.map((x) => [x.key, Number(x.value)])))) }, [])
  if (!state) return <Navigate to={'/app/sisa/' + id + '/request'} replace />
  if (l === undefined) return <Spinner />
  if (!l) return <Navigate to="/app/jelajahi" replace />
  const total = totalOf(l, state.qty, state.type)
  const sel = couriers.find((c) => c.code === cc) || couriers[0]
  const kurir = method === 'Kurir'
  const km = kurir && pos ? dist(pos, { lat: l.lat, lng: l.lng }) : null
  const kmUsed = Math.min(100, km == null ? 10 : km)
  const priceOf = (c) => c.base + c.per_km * Math.ceil(kmUsed)
  const courier = kurir && sel ? priceOf(sel) : 0
  const fee = Math.round((total * cfg.fee_pct) / 100)
  const grand = total + courier
  const jual = state.type === 'Jual'
  const needAddr = kurir && !address.trim()
  const send = async () => {
    setBusy(true)
    if (state.direct) {
      try {
        const rid = await rpc('sj_buy_now', { p_listing: l.id, p_qty: state.qty, p_method: method, p_courier: kurir ? (sel?.code || 'sisajadi') : null, p_address: kurir ? address.trim() : null, p_lat: kurir && pos ? pos.lat : null, p_lng: kurir && pos ? pos.lng : null })
        nav('/app/bayar/' + rid, { replace: true })
      } catch (e) { toast(e.message) }
      setBusy(false)
      return
    }
    const { data, error } = await supabase.from('sj_requests').insert({
      listing_id: l.id, requester_id: user.id, message: state.note || null, qty: state.qty, req_type: state.type,
      method, courier_code: kurir ? (sel?.code || 'sisajadi') : null, address: kurir ? address.trim() : (l.address || null), total, offer_item: state.offer_item || null, offer_qty: state.offer_qty || null,
      dest_lat: kurir && pos ? pos.lat : null, dest_lng: kurir && pos ? pos.lng : null,
    }).select('id').single()
    setBusy(false)
    if (error) return toast('Gagal mengirim: ' + error.message)
    nav('/app/request-berhasil/' + data.id, { replace: true })
  }
  const money = (n) => (n > 0 ? rupiah(n) : 'Rp 0')
  return (
    <>
      <Topbar title={state.direct ? 'Konfirmasi Pembelian' : 'Konfirmasi Request'} />
      <div className="card" style={{ padding: 24, maxWidth: 560 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 12 }}>
          <Thumb l={l} size={64} radius={14} icon={28} />
          <div><b>{l.title}</b><div className="muted" style={{ fontSize: 14 }}>{l.owner_name}</div></div>
        </div>
        <div className="kv"><span className="muted">Item</span><b>{state.qty} {l.unit} · {state.type}</b></div>
        {state.offer_item && <div className="kv"><span className="muted">Kamu tawarkan</span><b>{state.offer_item} ({state.offer_qty})</b></div>}
        <div className="field" style={{ marginTop: 14 }}><label>Metode Pengambilan</label>
          <Seg value={method} onChange={setMethod} options={['Ambil sendiri', 'Kurir']} style={{ margin: 0 }} /></div>
        <div className="kv"><span className="muted">Lokasi pengambilan (penjual)</span><b style={{ textAlign: 'right' }}>{l.address || l.city || 'Hubungi penjual'}</b></div>
        {kurir ? (
          <div className="field" style={{ marginTop: 10 }}><label>Alamat tujuan pengiriman</label>
            <textarea className="input" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Alamat lengkap yang dituju kurir" />
            <button type="button" className="btn sm sec" style={{ marginTop: 8 }} disabled={lokBusy} onClick={pakaiLokasi}>{lokBusy ? 'Mengambil alamat…' : pos ? 'Perbarui lokasiku & isi alamat' : 'Gunakan lokasiku (isi alamat & hitung ongkir)'}</button>
            {err && <div className="err" style={{ marginTop: 8 }}>{err}</div>}
          </div>
        ) : <div className="muted" style={{ fontSize: 14, margin: '8px 0' }}>Kamu mengambil sendiri ke lokasi penjual. Tidak ada ongkir.</div>}

        {kurir && <div className="field"><label>Pilih kurir</label>
          <div style={{ display: 'grid', gap: 8 }}>{couriers.map((c) => (
            <button key={c.code} type="button" className={'sel-chip' + (cc === c.code ? ' on' : '')} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', borderRadius: 14, padding: '10px 14px' }} onClick={() => setCc(c.code)}>
              <span><b>{c.name}</b><span className="muted" style={{ display: 'block', fontSize: 13 }}>{c.kind} · estimasi {c.eta}</span></span><b>{money(priceOf(c))}</b></button>))}</div></div>}
        <div className="card" style={{ padding: 16, background: 'var(--mint)', boxShadow: 'none', margin: '14px 0' }}>
          <b>Rincian Biaya {kurir ? '(estimasi)' : ''}</b>
          <div className="kv" style={{ borderTop: 0 }}><span>Harga barang</span><b>{state.type === 'Jual' ? money(total) : state.type}</b></div>
          {kurir && <div className="kv"><span>Ongkir {sel?.name} ({km == null ? '≈10 km, lokasi belum diketahui' : kmUsed.toFixed(1).replace('.', ',') + ' km'})</span><b>{money(courier)}</b></div>}
          {jual && <><div className="kv"><span>Biaya layanan platform ({cfg.fee_pct}%)</span><b>{money(fee)}</b></div>
          <div className="muted" style={{ fontSize: 13 }}>Biaya layanan dipotong dari pendapatan penyedia, tidak menambah tagihanmu.</div></>}
          <div className="kv"><b>{jual ? 'Total yang kamu bayar' : kurir ? 'Ongkir yang kamu bayar' : 'Total yang kamu bayar'}</b><b style={{ color: 'var(--green)', fontSize: 18 }}>{money(grand)}</b></div>
          <div className="muted" style={{ fontSize: 13 }}>{state.direct ? 'Setelah konfirmasi kamu langsung ke halaman pembayaran. Nilai final dihitung ulang server.' : jual ? 'Dibayar setelah penjual menerima request. Nilai final dihitung ulang server saat pembayaran.' : state.type === 'Barter' ? 'Tidak ada pembayaran barang. Setelah penjual menerima, kalian bertukar barang lalu sama-sama menekan konfirmasi serah terima.' + (kurir ? ' Ongkir dibayar setelah diterima.' : '') : 'Gratis. Setelah penjual menerima, ambil barangnya lalu tekan konfirmasi serah terima.' + (kurir ? ' Ongkir dibayar setelah diterima.' : '')}</div>
        </div>
        <label className="check" style={{ marginBottom: 18 }}><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />Saya menyetujui ringkasan di atas</label>
        <button className="btn block" disabled={!ok || busy || needAddr} onClick={send}>{busy ? 'Mengirim…' : needAddr ? 'Isi alamat tujuan' : state.direct ? 'Beli & Lanjut Bayar' : 'Konfirmasi'}</button>
      </div>
    </>
  )
}

export function PenawaranBarter() {
  const { id } = useParams()
  const { state } = useLocation()
  const nav = useNavigate()
  const l = useListing(id)
  const [f, setF] = useState({ item: '', qty: '', note: '' })
  if (!state) return <Navigate to={'/app/sisa/' + id + '/request'} replace />
  if (l === undefined) return <Spinner />
  if (!l) return <Navigate to="/app/jelajahi" replace />
  const send = (e) => {
    e.preventDefault()
    if (!f.item.trim() || !f.qty.trim()) return
    nav('/app/sisa/' + l.id + '/konfirmasi', { state: { ...state, type: 'Barter', offer_item: f.item.trim(), offer_qty: f.qty.trim(), note: [state.note, f.note].filter(Boolean).join(' | ') } })
  }
  return (
    <>
      <Topbar title="Penawaran Barter" sub="Status Barter: menunggu penawaranmu" />
      <form className="card" style={{ padding: 24, maxWidth: 560 }} onSubmit={send}>
        <div className="card" style={{ padding: 14, background: 'var(--mint)', boxShadow: 'none', marginBottom: 18 }}>
          <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>ITEM DIMINTA</span>
          <div><b>{l.title}</b> · {state.qty} {l.unit}</div>
          {l.need && <div className="muted" style={{ fontSize: 14 }}>Pemilik mencari: {l.need}</div>}
        </div>
        <h3 style={{ marginBottom: 12, fontSize: 16 }}>Yang kamu tawarkan</h3>
        <div className="field"><label>Nama sisa</label><input className="input" required value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })} placeholder="Contoh: Kardus bekas" /></div>
        <div className="field"><label>Jumlah</label><input className="input" required value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} placeholder="Contoh: 3 lusin" /></div>
        <div className="field"><label>Catatan penawaran</label><textarea className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></div>
        <button className="btn block">Kirim Penawaran</button>
        <button type="button" className="btn sec block" style={{ marginTop: 12 }} onClick={() => nav(-1)}>Batal</button>
      </form>
    </>
  )
}

export function RequestBerhasil() {
  const { id } = useParams()
  const nav = useNavigate()
  const [r, setR] = useState(undefined)
  useEffect(() => {
    supabase.from('sj_requests').select('*, sj_listings(*)').eq('id', id).maybeSingle().then(({ data }) => setR(data || null))
  }, [id])
  if (r === undefined) return <Spinner />
  if (!r) return <Navigate to="/app" replace />
  const l = r.sj_listings
  const chat = async () => { try { nav('/app/chat/' + (await rpc('sj_open_thread', { p_listing: l.id }))) } catch (e) { toast(e.message) } }
  return (
    <SuccessCard icon={CheckCircle2} title={r.req_type === 'Barter' ? 'Penawaran Terkirim' : 'Request Terkirim'} text="Menunggu konfirmasi penjual">
      <div className="card" style={{ padding: 14, boxShadow: 'none', background: 'var(--mint)', marginBottom: 20, textAlign: 'left' }}>
        <b>{l.title}</b>
        <div className="muted" style={{ fontSize: 14 }}>{r.qty} {l.unit} {r.total ? rupiah(r.total) : ''} · <span className={'tag ' + r.req_type}>{(r.req_type || '').toUpperCase()}</span></div>
        {r.offer_item && <div style={{ fontSize: 14, marginTop: 4 }}>Kamu tawarkan: <b>{r.offer_item}</b>{r.offer_qty ? ` (${r.offer_qty})` : ''}</div>}
      </div>
      <button className="btn block" onClick={chat}><MessageCircle size={18} />Lihat Pesan</button>
      <Link to="/app" className="btn sec block" style={{ marginTop: 12 }}>Kembali ke Beranda</Link>
    </SuccessCard>
  )
}
