import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, Upload, Repeat, Inbox, Award, Lightbulb, Mic, Bell, MessageCircle, Compass, Heart, CreditCard, Target, Users, Trophy, Leaf, Gift, Store, LifeBuoy } from 'lucide-react'
import { motion } from 'framer-motion'
import { supabase, CATEGORIES, num } from '../supabase'
import { useAuth } from '../auth'
import { Count, CatIcon } from '../components/ui'
import ListingCard from '../components/ListingCard'
import Pintasan from '../components/Pintasan'
import { useLive, useIsRefresh } from '../live'
import { useUnread } from '../unread'

// Sapaan menurut jam Jakarta (WIB): pagi 04-10, siang 11-14, sore 15-17, malam 18-03.
const sapaan = () => {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(new Date()))
  return h >= 4 && h < 11 ? 'Selamat pagi' : h < 15 && h >= 11 ? 'Selamat siang' : h >= 15 && h < 18 ? 'Selamat sore' : 'Selamat malam'
}

export default function Home() {
  const { profile } = useAuth()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('Semua')
  const [stats, setStats] = useState({ umkm: 0, listings: 0, selesai: 0, kg: 0 })
  const [items, setItems] = useState(null)
  const un = useUnread()
  const [greet, setGreet] = useState(sapaan)
  useEffect(() => { const t = setInterval(() => setGreet(sapaan()), 60000); return () => clearInterval(t) }, [])

  const tick = useLive(['sj_listings', 'sj_profiles', 'sj_requests'])
  const refresh = useIsRefresh(cat)
  useEffect(() => { supabase.rpc('sj_stats').then(({ data }) => data && setStats(data)) }, [tick])
  useEffect(() => {
    if (!refresh) setItems(null)
    let s = supabase.from('sj_listings').select('*').eq('status', 'aktif').order('created_at', { ascending: false }).limit(40)
    if (cat !== 'Semua') s = s.eq('category', cat)
    s.then(({ data }) => { const now = Date.now(); const f = (l) => (l.featured_until && new Date(l.featured_until) > now ? 1 : 0); setItems((data || []).map((l, i) => [l, i]).sort((a, b) => f(b[0]) - f(a[0]) || a[1] - b[1]).map((x) => x[0]).slice(0, 8)) })
  }, [cat, tick])

  const G = ['#E3F1E6', '#2E7D4F'], B = ['#DCEFF7', '#1D6B8A'], O = ['#FBE3D6', '#B5532A'], Y = ['#F7E7A6', '#8A6400']
  const menu = [
    [Compass, ...G, 'Jelajahi', '/app/jelajahi'], [Upload, ...G, 'Jual Sisa', '/app/jual'],
    [Repeat, ...B, 'Barter', '/app/jelajahi?mode=Barter'], [Inbox, ...O, 'Request', '/app/permintaan'],
    [MessageCircle, ...B, 'Pesan', '/app/chat'], [Target, ...Y, 'Misi', '/app/misi'],
    [Award, ...Y, 'Eco Point', '/app/eco-point'], [Gift, ...Y, 'Reward', '/app/reward'],
    [Heart, ...O, 'Favorit', '/app/favorit'],
    [CreditCard, ...O, 'Pembayaran', '/app/pembayaran'], [Store, ...G, 'UMKM', '/app/umkm'],
    [Leaf, ...G, 'Dampak', '/app/dampak'], [Users, ...B, 'Komunitas', '/app/komunitas'],
    [Trophy, ...Y, 'Peringkat', '/app/peringkat'], [Lightbulb, ...G, 'Ide Sisa', '/app/ide'],
    [LifeBuoy, ...B, 'Bantuan', '/app/bantuan'],
  ]
  return (
    <>
      <div style={{ marginBottom: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div className="muted" style={{ fontSize: 14 }}>{greet},</div>
          <h1 style={{ fontSize: 26 }}>{(profile?.full_name || profile?.business_name || 'Teman SisaJadi').split(' ')[0]}</h1>
        </div>
        <div className="hd-icons">
          <Link to="/app/chat" className="hd-btn" aria-label={`Pesan${un.messages ? `, ${un.messages} belum dibaca` : ''}`}><MessageCircle size={22} />{un.messages > 0 && <i>{un.messages > 99 ? '99+' : un.messages}</i>}</Link>
          <Link to="/app/notifikasi" className="hd-btn" aria-label={`Notifikasi${un.notifications ? `, ${un.notifications} belum dibaca` : ''}`}><Bell size={22} />{un.notifications > 0 && <i>{un.notifications > 99 ? '99+' : un.notifications}</i>}</Link>
        </div>
      </div>
      {(un.messages > 0 || un.notifications > 0) && (
        <Link to={un.messages > 0 ? '/app/chat' : '/app/notifikasi'} className="card inbox-info">
          <MessageCircle size={20} color="#2E7D4F" />
          <span>{un.messages > 0 && <b>{un.messages} pesan baru</b>}{un.messages > 0 && un.notifications > 0 && ' · '}{un.notifications > 0 && <b>{un.notifications} notifikasi baru</b>}</span>
          <span className="muted" style={{ marginLeft: 'auto' }}>Lihat ›</span>
        </Link>
      )}
      <form className="search" onSubmit={(e) => { e.preventDefault(); nav('/app/jelajahi?q=' + encodeURIComponent(q)) }}>
        <Search size={20} color="#2E7D4F" /><input placeholder="Cari ampas kopi, kain perca…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Mic size={18} color="#2E7D4F" />
      </form>
      <Pintasan items={menu} awal={8} style={{ marginTop: 16 }} />
      <motion.div className="dampak" style={{ marginTop: 18 }} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <span className="pill" style={{ background: 'rgba(255,255,255,.22)', color: '#fff', boxShadow: 'none' }}>Dampak Bersama</span>
        <b><Count to={Math.round(stats.kg)} /> kg</b>
        <div style={{ opacity: .9 }}>sisa produksi tercatat di SisaJadi</div>
        <div style={{ margin: '12px 0 4px' }}><div style={{ height: 8, borderRadius: 8, background: 'rgba(255,255,255,.3)' }}><div style={{ width: Math.min(100, Math.round((stats.kg / (stats.target || 3000)) * 100)) + '%', height: '100%', borderRadius: 8, background: '#fff' }} /></div><div style={{ fontSize: 14, marginTop: 4 }}>Target bulanan {Math.min(100, Math.round((stats.kg / (stats.target || 3000)) * 100))}%</div></div>
        <div className="pills"><span>{stats.umkm} UMKM</span><span>{stats.listings} sisa aktif</span><span>{stats.selesai} transaksi</span></div>
      </motion.div>
      <div className="grid g2" style={{ marginTop: 14 }}>
        <Link to="/app/misi" className="card" style={{ padding: 16 }}><b>Misi mingguan</b><div className="muted" style={{ fontSize: 14 }}>Selesaikan misi, klaim Eco Point</div></Link>
        <Link to="/app/ide/hasil" className="card" style={{ padding: 16 }}><b>Daftar Ide</b><div className="muted" style={{ fontSize: 14 }}>Ide pemanfaatan sisa produksi</div></Link>
      </div>
      <div className="sect"><h2>Kategori Sisa</h2><Link to="/app/kategori">Lihat semua ›</Link></div>
      <select className="input cat-select" value={cat === 'Semua' ? '' : cat} onChange={(e) => setCat(e.target.value || 'Semua')} aria-label="Kategori"><option value="">Semua kategori</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
      <div className="rowflex cat-chips">
        {['Semua', ...CATEGORIES].map((c) => <button key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{c !== 'Semua' && <CatIcon cat={c} size={16} />}{c}</button>)}
      </div>
      <div className="grid g3" style={{ marginTop: 10 }}>
        {items === null ? <div className="spin" /> : items.length === 0 ? <div className="empty">Belum ada sisa di kategori ini.</div> :
          items.map((l, i) => <ListingCard key={l.id} l={l} i={i} to={'/app/sisa/' + l.id} />)}
      </div>
    </>
  )
}
