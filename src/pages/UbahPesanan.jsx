import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { supabase, rupiah, rpc, toast, dist } from '../supabase'
import { useGeo, alamatDariLokasi } from '../geo'
import Topbar from '../components/Topbar'
import { Seg, Spinner, Empty } from '../components/ui'
import { Thumb } from '../components/ListingCard'

// Batalkan pesanan (hanya selama belum dibayar). Mengembalikan true bila berhasil.
export async function batalkanPesanan(id) {
  if (!window.confirm('Batalkan pesanan ini? Stok dikembalikan ke penjual dan Eco Point dari pesanan ini ditarik.')) return false
  try { await rpc('sj_cancel_order', { p_id: Number(id) }); toast('Pesanan dibatalkan'); return true }
  catch (e) { toast(e.message); return false }
}

// Batas bayar: 24 jam sejak pesanan diterima (dibatalkan otomatis oleh server setelahnya).
export const batasBayar = (iso) => {
  if (!iso) return ''
  const t = new Date(new Date(iso).getTime() + 24 * 3600 * 1000)
  return t.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(/\./g, ':')
}

const r2 = (n) => Math.round(n * 100) / 100

export default function UbahPesanan() {
  const { id } = useParams()
  const nav = useNavigate()
  const { pos, ask, err } = useGeo(false)
  const [d, setD] = useState(undefined)
  const [couriers, setCouriers] = useState([])
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const [lokBusy, setLokBusy] = useState(false)

  useEffect(() => {
    let off = false
    Promise.all([
      supabase.from('sj_requests').select('*, sj_listings(id,title,unit,price,quantity,lat,lng,address,city,image_url,category,owner_name,owner_id)').eq('id', id).maybeSingle(),
      supabase.from('sj_payments').select('id').eq('request_id', id).maybeSingle(),
      supabase.from('sj_couriers').select('*').eq('active', true).order('sort'),
    ]).then(([r, p, c]) => {
      if (off) return
      setCouriers(c.data || [])
      const q = r.data
      if (!q) return setD(null)
      setD({ q, paid: !!p.data })
      setF({ qty: Number(q.qty) || 1, method: q.method || 'Ambil sendiri', courier: q.courier_code || c.data?.[0]?.code || 'sisajadi', address: q.method === 'Kurir' ? (q.address || '') : '', note: q.message === 'Beli langsung' ? null : (q.message || '') })
    })
    return () => { off = true }
  }, [id])

  if (d === undefined) return <Spinner />
  if (!d) return <Navigate to="/app/permintaan?tab=keluar" replace />
  const { q, paid } = d
  const l = q.sj_listings
  const bisa = !paid && ['menunggu', 'diterima'].includes(q.status) && q.req_type === 'Jual'
  if (!bisa) return <Empty title="Pesanan tidak bisa diubah" text={paid ? 'Pesanan sudah dibayar.' : q.req_type !== 'Jual' ? 'Hanya pesanan beli yang bisa diubah. Untuk barter atau donasi, hubungi penjual lewat chat.' : 'Pesanan ini sudah ' + q.status + '.'}><Link className="btn sm" to="/app/permintaan?tab=keluar">Kembali</Link></Empty>

  // Stok yang bisa dipesan: sisa sekarang, ditambah jumlah pesanan ini bila stok sudah dipotong (status diterima).
  const maks = Math.max(0, r2((+l.quantity || 0) + (q.status === 'diterima' ? Number(q.qty) || 0 : 0)))
  const step = Math.min(l.unit === 'kg' ? 0.5 : 1, maks || 1)
  const set = (p) => setF((x) => ({ ...x, ...p }))
  const setQty = (n) => set({ qty: Math.min(maks, Math.max(0, r2(+n || 0))) })
  const kurir = f.method === 'Kurir'
  const km = kurir ? (pos ? dist(pos, { lat: l.lat, lng: l.lng }) : (q.dest_lat != null && q.dest_lng != null ? dist({ lat: q.dest_lat, lng: q.dest_lng }, { lat: l.lat, lng: l.lng }) : null)) : null
  const kmUsed = Math.min(100, km == null ? 10 : km)
  const sel = couriers.find((c) => c.code === f.courier) || couriers[0]
  const ongkir = kurir && sel ? sel.base + sel.per_km * Math.ceil(kmUsed) : 0
  const barang = Math.round((f.qty || 0) * l.price)
  const perluAlamat = kurir && !f.address.trim()
  const salah = !(f.qty > 0) || f.qty > maks

  const pakaiLokasi = async () => {
    if (lokBusy) return
    setLokBusy(true)
    const p = await ask()
    const a = p && await alamatDariLokasi(p.lat, p.lng)
    setLokBusy(false)
    if (a) { set({ address: a.alamat }); toast('Alamat terisi dari lokasimu. Lengkapi patokan bila perlu.') }
  }
  const simpan = async () => {
    setBusy(true)
    try {
      await rpc('sj_edit_order', {
        p_id: Number(id), p_qty: f.qty, p_method: f.method, p_courier: kurir ? (sel?.code || 'sisajadi') : null,
        p_address: kurir ? f.address.trim() : null, p_lat: kurir ? (pos?.lat ?? q.dest_lat ?? null) : null, p_lng: kurir ? (pos?.lng ?? q.dest_lng ?? null) : null, p_note: f.note,
      })
      toast('Pesanan diperbarui')
      nav(q.status === 'diterima' ? '/app/bayar/' + id : '/app/permintaan?tab=keluar', { replace: true })
    } catch (e) { toast(e.message); setBusy(false) }
  }
  const batal = async () => { if (await batalkanPesanan(id)) nav('/app/permintaan?tab=keluar', { replace: true }) }

  return (
    <>
      <Topbar title="Ubah Pesanan" sub={q.status === 'diterima' ? `Bayar sebelum ${batasBayar(q.accepted_at)}` : 'Bisa diubah selama belum dibayar'} />
      <div className="card" style={{ padding: 24, maxWidth: 560 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 12 }}>
          <Thumb l={l} size={64} radius={14} icon={28} />
          <div><b>{l.title}</b><div className="muted" style={{ fontSize: 14 }}>{l.owner_name} · {rupiah(l.price)}/{l.unit}</div></div>
        </div>
        <div className="field"><label htmlFor="ubah-qty">Jumlah ({l.unit})</label>
          <div className="stepper">
            <button type="button" onClick={() => setQty(Math.max(step, f.qty - step))} aria-label="Kurangi">−</button>
            <input id="ubah-qty" className="input" type="number" inputMode="decimal" min={0} max={maks} step="any" value={f.qty} onChange={(e) => set({ qty: e.target.value === '' ? '' : Math.min(maks, Math.max(0, +e.target.value)) })} />
            <button type="button" onClick={() => setQty(Math.min(maks, f.qty + step))} aria-label="Tambah">+</button>
            <span className="muted" style={{ fontSize: 13 }}>maks {maks} {l.unit}</span>
          </div></div>
        <div className="field"><label>Metode pengambilan</label><Seg value={f.method} onChange={(m) => set({ method: m })} options={['Ambil sendiri', 'Kurir']} style={{ margin: 0 }} /></div>
        {kurir ? (
          <>
            <div className="field"><label htmlFor="ubah-alamat">Alamat tujuan pengiriman</label>
              <textarea id="ubah-alamat" className="input" rows={2} maxLength={300} value={f.address} onChange={(e) => set({ address: e.target.value })} placeholder="Alamat lengkap yang dituju kurir" />
              <button type="button" className="btn sm sec" style={{ marginTop: 8 }} disabled={lokBusy} onClick={pakaiLokasi}>{lokBusy ? 'Mengambil alamat…' : 'Gunakan lokasiku (isi alamat otomatis)'}</button>
              {err && <div className="err" style={{ marginTop: 8 }}>{err}</div>}
            </div>
            <div className="field"><label>Pilih kurir</label>
              <div style={{ display: 'grid', gap: 8 }}>{couriers.map((c) => (
                <button key={c.code} type="button" className={'sel-chip' + (sel?.code === c.code ? ' on' : '')} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', borderRadius: 14, padding: '10px 14px' }} onClick={() => set({ courier: c.code })}>
                  <span><b>{c.name}</b><span className="muted" style={{ display: 'block', fontSize: 13 }}>{c.kind} · estimasi {c.eta}</span></span><b>{rupiah(c.base + c.per_km * Math.ceil(kmUsed))}</b></button>))}</div></div>
          </>
        ) : <div className="muted" style={{ fontSize: 14, margin: '4px 0 12px' }}>Kamu mengambil sendiri ke lokasi penjual. Tidak ada ongkir.</div>}
        {f.note !== null && <div className="field"><label htmlFor="ubah-note">Catatan untuk penjual</label><textarea id="ubah-note" className="input" maxLength={500} value={f.note} onChange={(e) => set({ note: e.target.value })} /></div>}
        <div className="card" style={{ padding: 16, background: 'var(--mint)', boxShadow: 'none', margin: '14px 0' }}>
          <b>Rincian baru {kurir ? '(estimasi)' : ''}</b>
          <div className="kv" style={{ borderTop: 0 }}><span>Harga barang</span><b>{rupiah(barang)}</b></div>
          {kurir && <div className="kv"><span>Ongkir {sel?.name} ({km == null ? '≈10 km, lokasi belum diketahui' : kmUsed.toFixed(1).replace('.', ',') + ' km'})</span><b>{rupiah(ongkir)}</b></div>}
          <div className="kv"><b>Total yang kamu bayar</b><b style={{ color: 'var(--green)', fontSize: 18 }}>{rupiah(barang + ongkir)}</b></div>
          <div className="muted" style={{ fontSize: 13 }}>Ongkir final dihitung ulang server saat pembayaran.</div>
        </div>
        <button className="btn block" disabled={busy || perluAlamat || salah} onClick={simpan}>{busy ? 'Menyimpan…' : perluAlamat ? 'Isi alamat tujuan' : 'Simpan perubahan'}</button>
        <button type="button" className="btn danger block" style={{ marginTop: 12 }} disabled={busy} onClick={batal}>Batalkan pesanan</button>
      </div>
    </>
  )
}
