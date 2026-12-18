import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, Star } from 'lucide-react'
import { motion } from 'framer-motion'
import { CAT, CatIcon } from './ui'
import { rupiah, fmtDist, supabase } from '../supabase'
import { VerifiedMark } from './Trust'

// Rating penjual dimuat sekali untuk semua kartu (cache 60 detik)
let cache = null, at = 0, pending = null
const loadRatings = () => {
  if (cache && Date.now() - at < 60000) return Promise.resolve(cache)
  if (!pending) pending = supabase.rpc('sj_seller_ratings').then(({ data }) => { cache = data || {}; at = Date.now(); pending = null; return cache }, () => { pending = null; return {} })
  return pending
}
export function useRating(ownerId) {
  const [r, setR] = useState(() => (ownerId && cache ? cache[ownerId] : null))
  useEffect(() => { if (!ownerId) return; let ok = true; loadRatings().then((c) => ok && setR(c[ownerId] || null)); return () => { ok = false } }, [ownerId])
  return r
}
export const RatingBadge = ({ ownerId }) => { const r = useRating(ownerId); return r ? <span className="rate"><Star size={13} fill="#F0B429" color="#F0B429" />{Number(r.avg).toFixed(1).replace('.', ',')} <small>({r.count})</small></span> : null }

export function Thumb({ l, size = 110, radius = 16, icon = 40 }) {
  const c = CAT[l.category] || CAT.Lainnya
  return l.image_url
    ? <img src={l.image_url} alt={l.title} loading="lazy" style={{ width: size === 'full' ? '100%' : size, height: size === 'full' ? 110 : size, objectFit: 'cover', borderRadius: radius }} />
    : <div className="lic" style={{ background: c.bg, width: size === 'full' ? '100%' : size, height: size === 'full' ? 110 : size, borderRadius: radius }}><CatIcon cat={l.category} size={icon} /></div>
}

export default function ListingCard({ l, to, i = 0, km }) {
  const card = (
    <motion.div className="card lcard" initial={typeof window !== 'undefined' && window.matchMedia?.('(max-width:700px)').matches ? false : { opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }} transition={{ duration: 0.45, delay: Math.min(i, 5) * 0.06 }}>
      <Thumb l={l} size="full" />
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <span className={'tag ' + l.mode}>{l.mode}</span><span className="tag">{l.category}</span>{l.featured_until && new Date(l.featured_until) > new Date() && <span className="tag" style={{ background: '#F7E7A6', color: '#7A5700' }}>★ Unggulan</span>}
      </div>
      <h3>{l.title}</h3>
      <div className="row"><b style={{ color: 'var(--green)' }}>{l.mode === 'Jual' ? rupiah(l.price) : l.mode}</b>
        <span className="muted">{Number(l.quantity).toLocaleString('id-ID')} {l.unit}</span></div>
      <div className="row muted"><span className="cut" style={{ display: 'flex', gap: 4, alignItems: 'center' }}><MapPin size={14} style={{ flex: 'none' }} /><span className="cut">{km != null ? fmtDist(km) : l.city || '-'}</span></span>
        <span className="cut" style={{ fontSize: 14 }}>{l.owner_name} <VerifiedMark ownerId={l.owner_id} /></span></div>
      {l.owner_id && <div className="row"><RatingBadge ownerId={l.owner_id} /></div>}
    </motion.div>
  )
  return to ? <Link to={to}>{card}</Link> : card
}

export function ListingRow({ l, to, km }) {
  return (
    <Link to={to} className="card list-item" style={{ gap: 14, flexWrap: 'nowrap' }}>
      <Thumb l={l} size={64} radius={14} icon={28} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <b style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.title}</b>
        <div className="muted" style={{ fontSize: 14 }}>{Number(l.quantity).toLocaleString('id-ID')} {l.unit} · {l.mode === 'Jual' ? rupiah(l.price) : l.mode}</div>
        <div className="muted" style={{ fontSize: 13 }}>{km != null ? fmtDist(km) : l.city || '-'} · {l.owner_name} <VerifiedMark ownerId={l.owner_id} /> <RatingBadge ownerId={l.owner_id} /></div>
      </div>
      <span className="btn sm" style={{ pointerEvents: 'none' }}>{l.mode === 'Jual' ? 'Beli' : l.mode === 'Barter' ? 'Barter' : 'Minta'}</span>
    </Link>
  )
}
