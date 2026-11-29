import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Search, Locate, Navigation } from 'lucide-react'
import { dist, fmtDist, rupiah } from '../supabase'
import { useWatchGeo } from '../geo'
import { useListings } from './Explore'
import Topbar from '../components/Topbar'
import { Thumb } from '../components/ListingCard'

// Titik tengah kota (perkiraan) untuk sisa yang penyedianya belum menyimpan koordinat GPS.
const CITIES = [
  ['tangerang selatan', -6.2889, 106.7179], ['jakarta selatan', -6.2615, 106.8106], ['jakarta barat', -6.1683, 106.7589], ['jakarta timur', -6.2250, 106.9004],
  ['jakarta utara', -6.1384, 106.8630], ['jakarta pusat', -6.1862, 106.8340], ['kemang', -6.2706, 106.8139], ['jakarta', -6.2088, 106.8456], ['bekasi', -6.2383, 106.9756],
  ['depok', -6.4025, 106.7942], ['bogor', -6.5971, 106.8060], ['tangerang', -6.1783, 106.6319], ['bandung', -6.9175, 107.6191], ['semarang', -6.9667, 110.4167],
  ['yogyakarta', -7.7956, 110.3695], ['jogja', -7.7956, 110.3695], ['surakarta', -7.5755, 110.8243], ['solo', -7.5755, 110.8243], ['surabaya', -7.2575, 112.7521],
  ['malang', -7.9666, 112.6326], ['medan', 3.5952, 98.6722], ['palembang', -2.9761, 104.7754], ['makassar', -5.1477, 119.4327], ['denpasar', -8.6705, 115.2126], ['bali', -8.4095, 115.1889],
]
const place = (l) => {
  if (l.lat != null && l.lng != null) return { lat: l.lat, lng: l.lng, est: false }
  const t = `${l.address || ''} ${l.city || ''}`.toLowerCase()
  const c = CITIES.find(([n]) => t.includes(n))
  return c ? { lat: c[1], lng: c[2], est: true } : null
}

export default function MapPage() {
  const [sp] = useSearchParams()
  const [q, setQ] = useState(sp.get('q') || '')
  const [qq, setQq] = useState(sp.get('q') || '')
  const [filter, setFilter] = useState('Semua')
  const [sel, setSel] = useState(null)
  const { pos, acc, err, on, start } = useWatchGeo()
  const items = useListings({ q: qq, cat: filter === 'Organik' ? 'Organik' : '' })
  const el = useRef(null), map = useRef(null), layer = useRef(null), me = useRef(null), ring = useRef(null)
  const centered = useRef(false), fitted = useRef(false)

  const shown = useMemo(() => (items || []).map((l) => ({ l, p: place(l) })).filter((x) => x.p).map((x) => {
    const km = pos ? dist(pos, x.p) : null
    return { ...x.l, _p: x.p, _km: km }
  }).filter((l) => {
    const max = filter === '< 1 km' ? 1 : filter === '< 5 km' ? 5 : filter === '< 10 km' ? 10 : null
    return max == null || (l._km != null && l._km < max)
  }).sort((a, b) => (a._km ?? 1e9) - (b._km ?? 1e9)), [items, filter, pos])

  useEffect(() => {
    map.current = L.map(el.current, { zoomControl: false }).setView([-6.2615, 106.8106], 11)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(map.current)
    L.control.zoom({ position: 'bottomright' }).addTo(map.current)
    layer.current = L.layerGroup().addTo(map.current)
    return () => map.current.remove()
  }, [])

  // penanda sisa, diperbarui realtime tanpa menggeser peta
  useEffect(() => {
    if (!map.current) return
    layer.current.clearLayers()
    shown.forEach((l) => {
      const m = L.marker([l._p.lat, l._p.lng], { icon: L.divIcon({ className: '', html: `<div class="pin${l._p.est ? ' est' : ''}"></div>`, iconSize: [30, 30], iconAnchor: [15, 30] }) })
      m.on('click', () => setSel(l)); m.addTo(layer.current)
    })
    if (!fitted.current && shown.length && !pos) {
      fitted.current = true
      const b = L.latLngBounds(shown.map((l) => [l._p.lat, l._p.lng]))
      map.current.fitBounds(b, { padding: [50, 50], maxZoom: 14 })
    }
  }, [shown]) // eslint-disable-line

  // posisi saya (langsung)
  useEffect(() => {
    if (!map.current || !pos) return
    if (!me.current) me.current = L.marker([pos.lat, pos.lng], { icon: L.divIcon({ className: '', html: '<div class="me-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), zIndexOffset: 1000 }).addTo(map.current)
    else me.current.setLatLng([pos.lat, pos.lng])
    if (acc) { if (!ring.current) ring.current = L.circle([pos.lat, pos.lng], { radius: Math.min(acc, 500), color: '#2F7DEB', weight: 1, fillOpacity: 0.08 }).addTo(map.current); else { ring.current.setLatLng([pos.lat, pos.lng]); ring.current.setRadius(Math.min(acc, 500)) } }
    if (!centered.current) {
      centered.current = true
      const near = shown.slice(0, 5).filter((l) => l._km != null && l._km < 30)
      if (near.length) map.current.fitBounds(L.latLngBounds([[pos.lat, pos.lng], ...near.map((l) => [l._p.lat, l._p.lng])]), { padding: [50, 50], maxZoom: 15 })
      else map.current.setView([pos.lat, pos.lng], 14)
    }
  }, [pos, acc, shown])

  const goMe = () => { start(); if (pos && map.current) map.current.setView([pos.lat, pos.lng], 15) }
  const pick = (l) => { setSel(l); map.current?.flyTo([l._p.lat, l._p.lng], Math.max(map.current.getZoom(), 14), { duration: 0.6 }); el.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }
  const nearest = shown.slice(0, 8)
  const estCount = shown.filter((l) => l._p.est).length

  return (
    <>
      <Topbar title="Peta Terdekat" sub="Sisa di sekitarmu, diperbarui langsung" />
      <form className="search" onSubmit={(e) => { e.preventDefault(); setQq(q) }}>
        <Search size={20} color="#2E7D4F" /><input placeholder="Cari lokasi atau sisa…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" onClick={goMe} aria-label="Lokasiku" style={{ background: 'none', border: 0, cursor: 'pointer' }}><Locate size={20} color={on ? '#2F7DEB' : '#2E7D4F'} /></button>
      </form>
      <div className="rowflex" style={{ margin: '10px 0' }}>
        {['Semua', '< 1 km', '< 5 km', '< 10 km', 'Organik'].map((f) => <button key={f} className={'chip' + (filter === f ? ' on' : '')} onClick={() => setFilter(f)}>{f}</button>)}
      </div>
      {err && <div className="err">{err} <button type="button" className="link-btn" onClick={start}>Coba lagi</button> Peta tetap bisa dipakai tanpa lokasi.</div>}
      <div style={{ position: 'relative' }}>
        <div className="map" ref={el} />
        {sel && (
          <Link to={'/app/sisa/' + sel.id} className="card list-item" style={{ position: 'absolute', left: 12, right: 12, bottom: 12, zIndex: 500, margin: 0, flexWrap: 'nowrap' }}>
            <Thumb l={sel} size={64} radius={14} icon={28} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>{sel.title}</b>
              <div className="muted" style={{ fontSize: 14 }}>{sel.quantity} {sel.unit} · {sel.mode === 'Jual' ? rupiah(sel.price) : sel.mode}{sel._km != null ? ' · ' + fmtDist(sel._km) : ''}</div>
            </div>
            <span className="btn sm" style={{ pointerEvents: 'none' }}>Lihat</span>
          </Link>
        )}
      </div>
      <div className="legend">
        <span>🟢 Lokasi tepat</span>{estCount > 0 && <span>🟡 Perkiraan kota ({estCount})</span>}<span>🔵 Posisimu{on ? ' (langsung)' : ''}</span><span>{shown.length} lokasi</span>
      </div>
      {shown.length === 0 && items && <div className="muted" style={{ textAlign: 'center', marginTop: 12 }}>Tidak ada sisa pada filter ini.</div>}
      {nearest.length > 0 && (
        <div className="nearest">
          <div className="sect"><h2>{pos ? 'Terdekat darimu' : 'Lokasi sisa'}</h2></div>
          {nearest.map((l) => (
            <div key={l.id} className="card list-item" style={{ flexWrap: 'nowrap', cursor: 'pointer' }} onClick={() => pick(l)}>
              <Thumb l={l} size={52} radius={12} icon={24} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <b>{l.title}</b>
                <div className="muted" style={{ fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.address || l.city || '-'}{l._p.est ? ' (perkiraan)' : ''}</div>
              </div>
              <div style={{ textAlign: 'right', fontSize: 14 }}><b style={{ color: 'var(--green)' }}>{l._km != null ? fmtDist(l._km) : '–'}</b><div><Link to={'/app/sisa/' + l.id} onClick={(e) => e.stopPropagation()} className="link-btn"><Navigation size={13} /> Detail</Link></div></div>
            </div>))}
        </div>
      )}
    </>
  )
}
