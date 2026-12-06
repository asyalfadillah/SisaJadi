import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, Trash2, MapPin, Plus } from 'lucide-react'
import { supabase, toast, rupiah } from '../supabase'
import { useAuth } from '../auth'
import { useGeo } from '../geo'
import { useLive } from '../live'
import Topbar from '../components/Topbar'
import { Empty, Spinner, CAT, CatIcon } from '../components/ui'

const KOSONG = { item: '', category: '', qty: '', unit: 'kg', max_price: '', mode: '', city: '' }
const SATUAN = ['kg', 'pcs', 'liter', 'meter', 'karung', 'lusin']

// Warna skor: hijau tua >= 80, hijau 65-79, kuning di bawahnya.
const skorStyle = (s) => ({ background: s >= 80 ? '#2E7D4F' : s >= 65 ? '#E3F1E6' : '#F7E7A6', color: s >= 80 ? '#fff' : s >= 65 ? '#2E7D4F' : '#8A6400' })

export function MatchRow({ l }) {
  const c = CAT[l.category] || CAT.Lainnya
  return (
    <Link to={'/app/sisa/' + l.id} className="card list-item" style={{ flexWrap: 'nowrap', textDecoration: 'none', color: 'inherit' }}>
      {l.image_url ? <img src={l.image_url} alt="" style={{ width: 56, height: 56, borderRadius: 14, objectFit: 'cover', flex: 'none' }} />
        : <div style={{ width: 56, height: 56, borderRadius: 14, background: c.bg, display: 'grid', placeItems: 'center', flex: 'none' }}><CatIcon cat={l.category} size={26} /></div>}
      <div style={{ flex: 1, minWidth: 0 }}>
        <b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.title}</b>
        <div className="muted" style={{ fontSize: 14 }}>{Number(l.quantity).toLocaleString('id-ID')} {l.unit} · {l.mode === 'Jual' ? rupiah(l.price) : l.mode} · {l.owner_name || l.city || 'UMKM'}</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>{(l.reasons || []).map((r) => <span key={r} className="tag">{r}</span>)}</div>
      </div>
      <span className="tag" style={{ ...skorStyle(l.score), fontWeight: 700, flex: 'none' }}>{l.score}%</span>
    </Link>
  )
}

export default function Kebutuhan() {
  const { user, profile } = useAuth()
  const { ask } = useGeo()
  const nav = useNavigate()
  const [rows, setRows] = useState(null)
  const [f, setF] = useState({ ...KOSONG, city: profile?.city || '' })
  const [pos, setPos] = useState(null)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const tick = useLive(['sj_wants', 'sj_listings'])
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  useEffect(() => {
    let off = false
    supabase.rpc('sj_my_matches').then(({ data, error }) => { if (!off) { if (error) toast(error.message); setRows(data || []) } })
    return () => { off = true }
  }, [tick])
  useEffect(() => { if (rows && rows.length === 0) setOpen(true) }, [rows])
  useEffect(() => { if (profile?.city) setF((x) => (x.city ? x : { ...x, city: profile.city })) }, [profile?.city])

  const lokasi = async () => { const p = await ask(); if (p) { setPos(p); toast('Lokasi dipakai untuk menghitung jarak') } else toast('Izin lokasi ditolak') }
  const simpan = async (e) => {
    e.preventDefault()
    if (busy) return
    if (f.item.trim().length < 2) return toast('Tulis barang yang kamu cari')
    setBusy(true)
    const { error } = await supabase.from('sj_wants').insert({
      user_id: user.id, item: f.item.trim(), category: f.category || null, qty: f.qty ? Number(f.qty) : null, unit: f.qty ? f.unit : null,
      max_price: f.max_price !== '' ? Math.round(Number(f.max_price)) : null, mode: f.mode || null, city: f.city.trim() || null, lat: pos?.lat ?? null, lng: pos?.lng ?? null,
    })
    setBusy(false)
    if (error) return toast(error.message)
    setF({ ...KOSONG, city: f.city }); setOpen(false); toast('Kebutuhan disimpan. Kami carikan sisa yang cocok.')
  }
  const hapus = async (id) => {
    const { error } = await supabase.from('sj_wants').delete().eq('id', id)
    if (error) toast(error.message); else setRows((r) => r.filter((x) => x.want.id !== id))
  }

  return (
    <>
      <Topbar title="Kebutuhan Saya" sub="Tulis bahan yang kamu cari, kami cocokkan dengan sisa UMKM" />
      {!open && (rows?.length ?? 0) < 5 && <button className="btn sm" onClick={() => setOpen(true)}><Plus size={16} />Tambah kebutuhan</button>}
      {open && (
        <form className="card" onSubmit={simpan} style={{ marginTop: 12, maxWidth: 560 }}>
          <div className="field"><label>Barang yang dicari</label><input className="input" value={f.item} maxLength={80} onChange={set('item')} placeholder="mis. ampas kopi, perca katun, palet kayu" /></div>
          <div className="field"><label>Kategori (opsional)</label>
            <select className="input" value={f.category} onChange={set('category')}><option value="">Semua kategori</option>{Object.keys(CAT).map((c) => <option key={c}>{c}</option>)}</select></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px', gap: 10 }}>
            <div className="field"><label>Jumlah dibutuhkan (opsional)</label><input className="input" type="number" inputMode="decimal" min="0" step="any" value={f.qty} onChange={set('qty')} /></div>
            <div className="field"><label>Satuan</label><select className="input" value={f.unit} onChange={set('unit')}>{SATUAN.map((s) => <option key={s}>{s}</option>)}</select></div>
          </div>
          <div className="field"><label>Cara memperoleh</label>
            <select className="input" value={f.mode} onChange={set('mode')}><option value="">Apa saja</option><option>Jual</option><option>Barter</option><option>Donasi</option></select></div>
          {(f.mode === '' || f.mode === 'Jual') && <div className="field"><label>Harga maksimal per satuan, Rp (opsional)</label><input className="input" type="number" inputMode="numeric" min="0" value={f.max_price} onChange={set('max_price')} /></div>}
          <div className="field"><label>Kota</label><input className="input" value={f.city} onChange={set('city')} placeholder="mis. Bandung" /></div>
          <button type="button" className="link-btn" style={{ margin: '0 0 12px', display: 'inline-flex', gap: 6, alignItems: 'center' }} onClick={lokasi}><MapPin size={15} />{pos ? 'Lokasi dipakai' : 'Pakai lokasiku untuk hitung jarak'}</button>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan & cocokkan'}</button>
            {rows?.length > 0 && <button type="button" className="btn sec" onClick={() => setOpen(false)}>Batal</button>}
          </div>
        </form>
      )}
      <div style={{ marginTop: 16, maxWidth: 720 }}>
        {rows === null ? <Spinner /> : rows.length === 0 ? <Empty icon={Search} title="Belum ada kebutuhan" text="Isi formulir di atas. Begitu ada sisa yang cocok, kamu dapat notifikasi." /> :
          rows.map(({ want: w, matches }) => (
            <section key={w.id} style={{ marginBottom: 22 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={{ margin: 0 }}>{w.item}</h3>
                  <div className="muted" style={{ fontSize: 14 }}>{[w.category, w.qty && Number(w.qty).toLocaleString('id-ID') + ' ' + w.unit, w.mode, w.max_price != null && 'maks ' + rupiah(w.max_price), w.city].filter(Boolean).join(' · ')}</div>
                </div>
                <button className="btn sec sm" onClick={() => hapus(w.id)} aria-label={'Hapus kebutuhan ' + w.item}><Trash2 size={16} /></button>
              </div>
              {matches.length === 0 ? <div className="card muted" style={{ fontSize: 14 }}>Belum ada sisa yang cocok. Kamu akan diberi tahu saat ada yang diunggah.</div> : matches.map((m) => <MatchRow key={m.id} l={m} />)}
              {matches.length > 0 && <button className="link-btn" style={{ margin: '4px 0 0' }} onClick={() => nav('/app/jelajahi?q=' + encodeURIComponent(w.item))}>Lihat semua hasil “{w.item}”</button>}
            </section>))}
      </div>
    </>
  )
}
