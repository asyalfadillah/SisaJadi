import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MapPin, Package, Store, Star, MessageCircle } from 'lucide-react'
import { Bg, Logo, Spinner, CAT, CatIcon, Empty } from '../components/ui'
import ListingCard from '../components/ListingCard'
import ShareButton from '../components/ShareButton'
import { VerifiedBadge } from '../components/Trust'
import { supabase, rupiah, timeAgo, fmtDate } from '../supabase'
import { useAuth } from '../auth'
import InstagramLink from '../components/Instagram'

function Shell({ children }) {
  const { user } = useAuth()
  return (
    <>
      <Bg />
      <header className="pub-bar">
        <div className="wrap">
          <Link to="/" aria-label="SisaJadi, beranda"><Logo size={20} /></Link>
          <div className="acts">
            {user ? <Link to="/app" className="btn sm">Buka aplikasi</Link>
              : <><Link to="/masuk" className="nav-login">Masuk</Link><Link to="/masuk?daftar=1" className="btn sm">Daftar gratis</Link></>}
          </div>
        </div>
      </header>
      <main className="pub-main"><div className="wrap">{children}</div></main>
      <footer className="foot"><div className="wrap">
        <div className="foot-l"><Logo size={16} /><span>SisaJadi: jual, barter, dan donasi sisa produksi UMKM.</span></div>
        <nav className="foot-links" aria-label="Tautan footer"><Link to="/">Beranda</Link><Link to="/tentang">Tentang</Link><Link to="/privasi">Kebijakan Privasi</Link><InstagramLink variant="teks" /></nav>
      </div></footer>
    </>
  )
}

const Tidak = ({ judul, teks }) => (
  <Shell><Empty icon={Package} title={judul} text={teks}><Link to="/" className="btn">Ke beranda SisaJadi</Link></Empty></Shell>
)

const Rating = ({ o }) => (o.count > 0
  ? <span className="rate"><Star size={14} fill="#F0B429" color="#F0B429" /> {Number(o.avg).toFixed(1).replace('.', ',')} <small>({o.count} ulasan)</small></span>
  : <span className="muted" style={{ fontSize: 14 }}>Belum ada ulasan</span>)

export function SisaPublik() {
  const { id } = useParams()
  const { user } = useAuth()
  const [d, setD] = useState(undefined)
  useEffect(() => {
    let ok = true
    setD(undefined)
    supabase.rpc('sj_public_listing', { p_id: Number(id) || 0 }).then(({ data, error }) => { if (ok) setD(error || !data?.listing || !data?.owner ? null : data) })
    return () => { ok = false }
  }, [id])
  useEffect(() => { document.title = d?.listing ? `${d.listing.title} · Sisa Jadi` : 'Sisa Jadi' }, [d])
  if (d === undefined) return <Shell><Spinner /></Shell>
  if (!d) return <Tidak judul="Sisa ini tidak tersedia" teks="Sisa mungkin sudah terjual, diambil, atau dinonaktifkan pemiliknya." />
  const l = d.listing, o = d.owner
  const c = CAT[l.category] || CAT.Lainnya
  const url = window.location.origin + '/sisa/' + l.id
  const masuk = '/masuk?daftar=1&next=' + encodeURIComponent('/app/sisa/' + l.id)
  return (
    <Shell>
      <div className="grid g2" style={{ alignItems: 'start', gap: 28 }}>
        <div>
          {l.image_url ? <img className="pub-img" src={l.image_url} alt={l.title} />
            : <div className="pub-ph" style={{ background: c.bg }}><CatIcon cat={l.category} size={72} /></div>}
        </div>
        <div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><span className={'tag ' + l.mode}>{l.mode}</span><span className="tag">{l.category}</span>{l.condition && <span className="tag">{l.condition}</span>}</div>
          <h1 className="pub-h1">{l.title}</h1>
          <div className="pub-price">{l.mode === 'Jual' ? rupiah(l.price) : l.mode}</div>
          <div className="muted" style={{ marginTop: 6, display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 14.5 }}>
            <span>{Number(l.quantity).toLocaleString('id-ID')} {l.unit} tersedia</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><MapPin size={14} />{l.city || '-'}</span><span>{timeAgo(l.created_at)}</span>
          </div>
          {l.description && <p style={{ marginTop: 16, lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>{l.description}</p>}
          <Link to={'/umkm/' + o.id} className="pub-owner">
            <span className="pub-ava" aria-hidden="true">{o.name.slice(0, 1).toUpperCase()}</span>
            <span style={{ minWidth: 0 }}><b>{o.name}</b>{o.verified && <> <VerifiedBadge size={15} /></>}{o.premium && <> <span className="tag" style={{ background: '#F7E7A6', color: '#7A5700' }}>Premium</span></>}
              <div style={{ fontSize: 13.5 }}><Rating o={o} /> {o.type && <span className="muted">· {o.type}</span>}</div></span>
          </Link>
          <div className="pub-cta" style={{ marginTop: 18 }}>
            <h3 style={{ margin: '0 0 6px' }}>{l.mode === 'Barter' ? 'Tertarik barter?' : l.mode === 'Donasi' ? 'Butuh sisa ini?' : 'Tertarik membeli?'}</h3>
            <p className="muted" style={{ fontSize: 14.5, margin: '0 0 14px' }}>{user ? 'Buka di aplikasi untuk mengajukan request atau chat dengan penjual.' : 'Daftar gratis untuk mengajukan request dan chat dengan penjual.'}</p>
            {user ? <Link to={'/app/sisa/' + l.id} className="btn block"><MessageCircle size={18} />Buka di aplikasi</Link>
              : <><Link to={masuk} className="btn block">Daftar gratis untuk meminta</Link>
                <Link to={'/masuk?next=' + encodeURIComponent('/app/sisa/' + l.id)} className="btn sec block" style={{ marginTop: 10 }}>Sudah punya akun? Masuk</Link></>}
            <div style={{ marginTop: 12 }}><ShareButton inline url={url} title={l.title} text={`${l.title} (${l.mode}) di SisaJadi`} /></div>
          </div>
        </div>
      </div>
      {d.more?.length > 0 && (
        <section style={{ marginTop: 40 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 22 }}>Sisa lain dari {o.name}</h2><Link to={'/umkm/' + o.id} className="btn sm sec"><Store size={16} />Lihat toko</Link>
          </div>
          <div className="grid g4">{d.more.map((m, i) => <ListingCard key={m.id} l={{ ...m, owner_id: null, owner_name: o.name }} i={i} to={'/sisa/' + m.id} />)}</div>
        </section>
      )}
    </Shell>
  )
}

export function TokoPublik() {
  const { id } = useParams()
  const [d, setD] = useState(undefined)
  useEffect(() => {
    let ok = true
    setD(undefined)
    const valid = /^[0-9a-f-]{36}$/i.test(id)
    if (!valid) { setD(null); return }
    supabase.rpc('sj_public_store', { p_id: id }).then(({ data, error }) => { if (ok) setD(error || !data?.owner ? null : { ...data, listings: data.listings || [] }) })
    return () => { ok = false }
  }, [id])
  useEffect(() => { document.title = d?.owner ? `${d.owner.name} · Sisa Jadi` : 'Sisa Jadi' }, [d])
  if (d === undefined) return <Shell><Spinner /></Shell>
  if (!d) return <Tidak judul="Toko tidak ditemukan" teks="Tautan mungkin salah atau toko ini sudah tidak ada." />
  const o = d.owner, ls = d.listings || []
  const url = window.location.origin + '/umkm/' + o.id
  return (
    <Shell>
      <div className="pub-store-h">
        <span className="pub-ava" aria-hidden="true">{o.name.slice(0, 1).toUpperCase()}</span>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1 className="pub-h1" style={{ margin: 0 }}>{o.name} {o.verified && <VerifiedBadge size={20} label />}</h1>
          <div className="muted" style={{ fontSize: 14.5, marginTop: 4, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            {o.type && <span>{o.type}</span>}{o.city && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><MapPin size={14} />{o.city}</span>}
            <Rating o={o} /><span>Bergabung {fmtDate(o.since, { month: 'long', year: 'numeric' })}</span>
          </div>
          {o.desc && <p style={{ margin: '10px 0 0', lineHeight: 1.6, maxWidth: 640 }}>{o.desc}</p>}
        </div>
        <ShareButton inline url={url} title={o.name} text={`Lihat sisa produksi dari ${o.name} di SisaJadi`} label="Bagikan toko" />
      </div>
      <h2 style={{ fontSize: 22, margin: '0 0 14px' }}>Sisa yang tersedia ({ls.length})</h2>
      {ls.length === 0 ? <Empty icon={Package} title="Belum ada sisa aktif" text="Toko ini belum memiliki sisa yang tersedia saat ini." />
        : <div className="grid g4">{ls.map((l, i) => <ListingCard key={l.id} l={{ ...l, owner_id: null }} i={i} to={'/sisa/' + l.id} />)}</div>}
    </Shell>
  )
}
