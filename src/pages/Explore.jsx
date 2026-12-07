import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, Map as MapIcon, List, SlidersHorizontal, X } from 'lucide-react'
import { supabase, CATEGORIES, MODES, dist } from '../supabase'
import { useGeo } from '../geo'
import ListingCard, { ListingRow } from '../components/ListingCard'
import { useLive, useIsRefresh } from '../live'

export function useListings({ q = '', cat = '', mode = '', limit = 80 } = {}) {
  const [items, setItems] = useState(null)
  const tick = useLive(['sj_listings'])
  const refresh = useIsRefresh(q, cat, mode, limit)
  useEffect(() => {
    if (!refresh) setItems(null)
    let s = supabase.from('sj_listings').select('*').eq('status', 'aktif').order('created_at', { ascending: false }).limit(limit)
    if (cat) s = s.eq('category', cat)
    if (mode) s = s.eq('mode', mode)
    if (q) { const t = q.replace(/[%,()]/g, ' '); s = s.or(`title.ilike.%${t}%,city.ilike.%${t}%,owner_name.ilike.%${t}%,category.ilike.%${t}%`) }
    s.then(({ data }) => { const now = Date.now(); const f = (l) => (l.featured_until && new Date(l.featured_until) > now ? 1 : 0); setItems((data || []).map((l, i) => [l, i]).sort((a, b) => f(b[0]) - f(a[0]) || a[1] - b[1]).map((x) => x[0])) })
  }, [q, cat, mode, limit, tick])
  return items
}

export function sortListings(items, sort, pos) {
  if (!items) return items
  const a = items.map((l) => ({ l, km: dist(pos, l) }))
  if (sort === 'Terdekat') a.sort((x, y) => (x.km ?? 1e9) - (y.km ?? 1e9))
  else if (sort === 'Termurah') a.sort((x, y) => x.l.price - y.l.price)
  return a
}

export default function Explore() {
  const [sp, setSp] = useSearchParams()
  const q = sp.get('q') || '', cat = sp.get('kategori') || '', mode = sp.get('mode') || '', sort = sp.get('urut') || 'Terbaru'
  const [text, setText] = useState(q)
  const [fopen, setFopen] = useState(false)
  const aktif = (cat ? 1 : 0) + (mode ? 1 : 0) + (sort !== 'Terbaru' ? 1 : 0)
  const { pos, ask, err } = useGeo()
  const items = useListings({ q, cat, mode })
  const upd = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true }) }
  const rows = useMemo(() => sortListings(items, sort, pos), [items, sort, pos])
  useEffect(() => { if (sort === 'Terdekat' && !pos) ask() }, [sort, pos, ask])

  return (
    <>
      <div className="hero-img" role="img" aria-label="Tumpukan sisa produksi: kayu, kardus, kain, botol, dan ampas kopi">
        <div className="hero-img-t"><h1>Jelajahi</h1><p>Cari sisa produksi yang kamu butuhkan</p></div>
      </div>
      <form className="search" onSubmit={(e) => { e.preventDefault(); upd('q', text) }}>
        <Search size={20} color="#2E7D4F" /><input placeholder="Cari judul, kota, kategori, atau nama usaha" value={text} onChange={(e) => setText(e.target.value)} />
      </form>
      <div className="fbar">
        <span className="chip on"><List size={16} />Daftar</span>
        <Link className="chip" to={'/app/peta' + (q ? '?q=' + encodeURIComponent(q) : '')}><MapIcon size={16} />Peta</Link>
        <button type="button" className={'chip' + (aktif ? ' on' : '')} aria-expanded={fopen} onClick={() => setFopen(!fopen)}><SlidersHorizontal size={16} />Filter{aktif > 0 && <b className="fcount">{aktif}</b>}</button>
      </div>
      {fopen && (
        <div className="card fpanel">
          <div className="field"><label>Kategori</label><select className="input" value={cat} onChange={(e) => upd('kategori', e.target.value)}><option value="">Semua kategori</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
          <div className="field"><label>Jenis</label><select className="input" value={mode} onChange={(e) => upd('mode', e.target.value)}><option value="">Semua jenis</option>{MODES.map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
          <div className="field"><label>Urutkan</label><select className="input" value={sort} onChange={(e) => upd('urut', e.target.value === 'Terbaru' ? '' : e.target.value)}>{['Terbaru', 'Terdekat', 'Termurah'].map((o) => <option key={o}>{o}</option>)}</select></div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn sm sec" disabled={!aktif} onClick={() => { const n = new URLSearchParams(sp); ['kategori', 'mode', 'urut'].forEach((k) => n.delete(k)); setSp(n, { replace: true }) }}><X size={14} />Reset</button>
            <button type="button" className="btn sm" onClick={() => setFopen(false)}>Selesai</button>
          </div>
        </div>
      )}
      {sort === 'Terdekat' && !pos && <div className="err">{err || 'Mengambil lokasimu…'} Urutan jarak butuh izin lokasi.</div>}
      <div className="grid g3" style={{ marginTop: 14 }}>
        {rows === null ? <div className="spin" /> : rows.length === 0 ? <div className="empty">Tidak ada sisa yang cocok.</div> :
          rows.map(({ l, km }, i) => <ListingCard key={l.id} l={l} i={i} km={sort === 'Terdekat' ? km : null} to={'/app/sisa/' + l.id} />)}
      </div>
    </>
  )
}
