import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { motion, useScroll, useTransform, useSpring } from 'framer-motion'
import { Menu, X, Upload, Repeat, Gift, Award, Lightbulb, MapPin, Search, ArrowRight, Heart, Users, Recycle as RIcon, Sprout, Check, Star } from 'lucide-react'
import { Bg, Logo, Reveal, Count, CAT, CatIcon } from '../components/ui'
import ListingCard from '../components/ListingCard'
import { supabase, rupiah } from '../supabase'
import { useAuth } from '../auth'

const n = (v) => Number(v) || 0
// Angka statistik: kerangka abu-abu saat memuat, strip bila gagal, hitung naik bila ada.
const Num = ({ stats, k, suffix, round }) => stats === null ? <span className="skel num-skel" aria-hidden="true" /> : stats === false ? '–' : <Count to={round ? Math.round(n(stats[k])) : n(stats[k])} suffix={suffix} />
const links = [['Informasi', '#informasi'], ['Cara Kerja', '#cara-kerja'], ['Dampak', '#dampak'], ['FAQ', '#faq']]

export default function Landing() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [stats, setStats] = useState(null) // null = memuat, false = gagal
  const [items, setItems] = useState(null)
  const [rev, setRev] = useState(null)
  const { scrollY } = useScroll()
  const yPhone = useTransform(scrollY, [0, 500], [0, -50])
  const yBlob = useTransform(scrollY, [0, 600], [0, 90])
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.3 })
  const [active, setActive] = useState('')
  const goto = (e, h) => {
    const el = document.querySelector(h); if (!el) return
    e.preventDefault()
    // tutup menu HP dulu, supaya tinggi navbar sudah final saat posisi tujuan dihitung
    flushSync(() => setOpen(false))
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: reduce ? 'auto' : 'smooth' })
    history.replaceState(null, '', h)
  }

  // menu navbar menyala sesuai bagian yang sedang dibaca
  useEffect(() => {
    const els = links.map(([, h]) => document.querySelector(h)).filter(Boolean)
    if (!('IntersectionObserver' in window) || !els.length) return
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setActive('#' + e.target.id) }), { rootMargin: '-40% 0px -55% 0px' })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    supabase.rpc('sj_public_reviews').then(({ data }) => setRev(data || null), () => {})
    supabase.rpc('sj_stats').then(({ data }) => setStats(data || false), () => setStats(false))
    supabase.from('sj_listings').select('*').eq('status', 'aktif').order('created_at', { ascending: false }).limit(4)
      .then(({ data }) => setItems(data || []), () => setItems([]))
  }, [])

  const auth = user
    ? <Link to="/app" className="btn sm">Buka Aplikasi</Link>
    : <><Link to="/masuk" className="nav-login">Masuk</Link><Link to="/masuk?daftar=1" className="btn sm hide-s">Daftar</Link></>

  return (
    <>
      <Bg />
      <motion.div className="scroll-bar" style={{ scaleX: progress }} aria-hidden="true" />
      <motion.header className="nav" initial={{ y: -80 }} animate={{ y: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }}>
        <div className="wrap">
          <a href="#top"><Logo size={20} /></a>
          <ul>{links.map(([t, h]) => <li key={h}><a href={h} onClick={(e) => goto(e, h)} className={active === h ? 'on' : ''}>{t}</a></li>)}</ul>
          <div className="acts">{auth}
            <button className="burger" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X size={20} /> : <Menu size={20} />}</button></div>
        </div>
        <nav className={'mnav' + (open ? ' open' : '')}>
          {links.map(([t, h]) => <a key={h} href={h} onClick={(e) => goto(e, h)}>{t}</a>)}
        </nav>
      </motion.header>

      <main id="top">
        <section className="hero">
          <div className="wrap">
            <div>
              <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.7 }}>
                Sisa produksi jadi <em>bernilai lagi</em>
              </motion.h1>
              <motion.p className="lead" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.7 }}>
                SisaJadi mempertemukan UMKM yang punya sisa produksi dengan pihak yang membutuhkannya. Jual, barter, atau donasikan, lalu kumpulkan Eco Point dari setiap transaksi.
              </motion.p>
              <motion.div className="ctas" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
                <Link to={user ? '/app' : '/masuk?daftar=1'} className="btn">Mulai Sekarang <ArrowRight size={18} /></Link>
                <a href="#informasi" onClick={(e) => goto(e, '#informasi')} className="btn sec">Pelajari Dulu</a>
              </motion.div>
              <motion.div className="mini" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
                <div><b><Num stats={stats} k="umkm" /></b><span>UMKM bergabung</span></div>
                <div><b><Num stats={stats} k="listings" /></b><span>Sisa tersedia</span></div>
                <div><b><Num stats={stats} k="kg" suffix=" kg" round /></b><span>Sisa tercatat</span></div>
              </motion.div>
            </div>

            <motion.div className="device" style={{ y: yPhone }} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, duration: 0.8 }}>
              <div className="phone"><div className="phone-in">
                <Logo size={16} />
                <div className="mock-search"><Search size={15} style={{ marginRight: 8 }} />Cari ampas kopi, kain perca…</div>
                <div className="mock-menu">
                  {[['Jual Sisa', '#E3F1E6'], ['Barter', '#DCEFF7'], ['Request', '#FBE3D6'], ['Eco Point', '#F7E7A6'], ['Ide Sisa', '#E3F1E6']].map(([t, c]) => <div key={t}><span style={{ background: c }} />{t}</div>)}
                </div>
                <div className="mock-impact"><small>Sisa tercatat</small><b>{stats ? n(stats.kg).toLocaleString('id-ID') + ' kg' : stats === null ? <span className="skel num-skel" aria-hidden="true" /> : '–'}</b></div>
                <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                  {['Semua', 'Organik', 'Tekstil'].map((t, i) => <span key={t} className="chip" style={i === 0 ? { background: '#2E7D4F', color: '#fff', height: 32, fontSize: 13 } : { height: 32, fontSize: 13 }}>{t}</span>)}
                </div>
                {items === null && <div className="mock-list" aria-hidden="true">{[0, 1].map((i) => <div key={i} className="mock-item"><span className="mi-ic skel" /><div><i className="skel" style={{ width: '70%' }} /><i className="skel" style={{ width: '45%' }} /></div></div>)}</div>}
                {items && items.length > 0 && <div className="mock-list">{items.slice(0, 2).map((l) => (
                  <div key={l.id} className="mock-item">
                    <span className="mi-ic" style={{ background: (CAT[l.category] || CAT.Lainnya).bg }}><CatIcon cat={l.category} size={20} /></span>
                    <div><b>{l.title}</b><small>{Number(l.quantity).toLocaleString('id-ID')} {l.unit} · {l.mode === 'Jual' ? rupiah(l.price) : l.mode}</small></div>
                  </div>))}</div>}
              </div></div>
              <span className="float-chip fc1" aria-hidden="true"><Upload size={15} /> Jual Sisa</span>
              <span className="float-chip fc2" aria-hidden="true"><Award size={15} /> Eco Point</span>
              <span className="float-chip fc3" aria-hidden="true"><Repeat size={15} /> Barter</span>
            </motion.div>
          </div>
        </section>

        <section className="sec" id="informasi">
          <div className="wrap">
            <Reveal className="sec-h"><h2>Apa itu SisaJadi?</h2>
              <p>Banyak UMKM menghasilkan sisa produksi yang terbuang, sementara pihak lain justru mencarinya. SisaJadi menjembatani keduanya.</p></Reveal>
            <div className="grid g3">
              {[
                [RIcon, '#E3F1E6', '#2E7D4F', 'Kurangi limbah', 'Sisa produksi seperti ampas kopi, perca kain, dan kardus tidak berakhir di tempat sampah, tetapi dipakai ulang.'],
                [Users, '#DCEFF7', '#1D6B8A', 'Hubungkan UMKM', 'Penghasil sisa bertemu pembeli, pengrajin, dan komunitas yang membutuhkan bahan baku murah.'],
                [Heart, '#FBE3D6', '#B5532A', 'Nilai ekonomi baru', 'Sisa bisa dijual, ditukar, atau didonasikan. Setiap transaksi memberi Eco Point yang bisa ditukar reward.'],
              ].map(([I, bg, fg, t, d], i) => (
                <Reveal key={t} delay={i * 0.1}><div className="card info-card">
                  <div className="ic" style={{ background: bg }}><I size={26} color={fg} /></div><h3>{t}</h3><p>{d}</p></div></Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="sec" id="menu">
          <div className="wrap">
            <Reveal className="sec-h"><h2>Fitur</h2></Reveal>
            <div className="grid g3">
              {[
                [Upload, '#E3F1E6', '#2E7D4F', 'Jual Sisa', 'Unggah sisa produksi lengkap dengan jumlah, harga, dan lokasi.'],
                [Repeat, '#DCEFF7', '#1D6B8A', 'Barter', 'Tukar sisa dengan sisa lain tanpa uang.'],
                [Gift, '#FBE3D6', '#B5532A', 'Request & Donasi', 'Ajukan permintaan sisa dan pantau jawaban pemilik.'],
                [Award, '#F7E7A6', '#8A6400', 'Eco Point', 'Kumpulkan poin dari transaksi dan tukar dengan reward.'],
                [Lightbulb, '#E3F1E6', '#2E7D4F', 'Ide Sisa', 'Inspirasi mengolah sisa menjadi produk baru.'],
                [MapPin, '#ECE6F6', '#6A4BA3', 'Jelajahi Terdekat', 'Cari sisa berdasarkan kategori, jenis, dan kota.'],
              ].map(([I, bg, fg, t, d], i) => (
                <Reveal key={t} delay={(i % 3) * 0.08}><div className="card menu-card">
                  <div className="ic" style={{ background: bg, width: 52, height: 52, borderRadius: 16, display: 'grid', placeItems: 'center', marginBottom: 14 }}><I size={24} color={fg} /></div>
                  <h3 style={{ fontSize: 17, marginBottom: 6 }}>{t}</h3><p className="muted" style={{ fontSize: 14, lineHeight: 1.65 }}>{d}</p></div></Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="sec" id="cara-kerja">
          <div className="wrap">
            <Reveal className="sec-h"><h2>Cara kerja</h2></Reveal>
            <div className="steps">
              {[['Daftar', 'Buat akun dengan email atau Google.'], ['Unggah atau cari', 'Pasang sisa produksimu atau jelajahi sisa orang lain.'], ['Ajukan & sepakati', 'Kirim request, pemilik menerima atau menolak.'], ['Dapat poin', 'Transaksi selesai, Eco Point masuk ke kedua pihak.']].map(([t, d], i) => (
                <Reveal key={t} delay={i * 0.1}><div className="card step"><div className="n">{i + 1}</div><h3 style={{ fontSize: 17, marginBottom: 6 }}>{t}</h3><p className="muted" style={{ fontSize: 14, lineHeight: 1.65 }}>{d}</p></div></Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="sec" id="kenapa-daftar">
          <div className="wrap">
            <Reveal className="sec-h"><h2>Kenapa daftar di SisaJadi?</h2>
              <p>Dua sisi yang saling membutuhkan. Pilih peranmu, atau jalani keduanya dengan satu akun.</p></Reveal>
            <div className="grid g2">
              {[
                [Upload, '#E3F1E6', '#2E7D4F', 'Kalau kamu punya sisa produksi', ['Sisa yang biasanya terbuang bisa dijual, ditukar, atau didonasikan.', 'Pembayaran ditahan sampai transaksi selesai, jadi sama-sama aman.', 'Setiap transaksi memberi Eco Point yang bisa ditukar reward.', 'Ada chat dengan pembeli, dan chat langsung ke admin kalau ada kendala.']],
                [Search, '#DCEFF7', '#1D6B8A', 'Kalau kamu butuh bahan baku', ['Cari bahan dari UMKM terdekat lewat kategori dan peta.', 'Ajukan request atau tawarkan barter tanpa uang.', 'Lihat rating dan ulasan penjual sebelum sepakat.', 'Ambil sendiri atau pakai kurir, sesuai yang kamu butuhkan.']],
              ].map(([I, bg, fg, t, pts], i) => (
                <Reveal key={t} delay={i * 0.1}><div className="card why-card">
                  <div className="ic" style={{ background: bg }}><I size={24} color={fg} /></div><h3>{t}</h3>
                  <ul>{pts.map((x) => <li key={x}><Check size={18} color={fg} />{x}</li>)}</ul></div></Reveal>
              ))}
            </div>
            <Reveal><div style={{ textAlign: 'center', marginTop: 32 }}>
              <Link to={user ? '/app' : '/masuk?daftar=1'} className="btn">{user ? 'Buka Aplikasi' : 'Daftar Sekarang'} <ArrowRight size={18} /></Link></div></Reveal>
          </div>
        </section>

        <section className="sec" id="dampak">
          <div className="wrap">
            <Reveal><motion.div className="impact" style={{ y: yBlob }}>
              <h2 style={{ fontSize: 'clamp(26px,3.6vw,38px)', margin: '14px 0 0' }}>Tercatat di SisaJadi</h2>
              <div className="cnt">
                <div><b><Num stats={stats} k="umkm" /></b><span>UMKM</span></div>
                <div><b><Num stats={stats} k="listings" /></b><span>Sisa aktif</span></div>
                <div><b><Num stats={stats} k="selesai" /></b><span>Transaksi selesai</span></div>
                <div><b><Num stats={stats} k="kg" round /></b><span>Kilogram tercatat</span></div>
              </div>
            </motion.div></Reveal>
          </div>
        </section>

        {rev && rev.count >= 3 && rev.items?.length >= 2 && (
          <section className="sec" id="ulasan">
            <div className="wrap">
              <Reveal className="sec-h"><h2>Kata pengguna</h2>
                <p><b>{Number(rev.avg).toLocaleString('id-ID')}</b> dari 5 · {rev.count} ulasan dari transaksi nyata</p></Reveal>
              <div className="grid g3">
                {rev.items.slice(0, 3).map((r, i) => (
                  <Reveal key={i} delay={i * 0.08}><figure className="card review-card">
                    <div className="stars" aria-label={`${r.rating} dari 5`}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={16} fill={n <= r.rating ? '#E6B422' : 'none'} color={n <= r.rating ? '#E6B422' : '#C9D3CB'} />)}</div>
                    <blockquote>“{r.comment}”</blockquote>
                    <figcaption>{r.name || 'Pengguna SisaJadi'}</figcaption>
                  </figure></Reveal>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="sec" id="terbaru">
          <div className="wrap">
            <Reveal className="sec-h"><h2>Sisa terbaru</h2><p>Masuk untuk mengajukan request ke pemiliknya.</p></Reveal>
            {items === null && <div className="grid g4" aria-hidden="true">{[0, 1, 2, 3].map((i) => <div key={i} className="card" style={{ display: 'grid', gap: 10 }}><div className="skel" style={{ height: 110, borderRadius: 16 }} /><i className="skel" style={{ height: 14, width: '75%', borderRadius: 7 }} /><i className="skel" style={{ height: 12, width: '45%', borderRadius: 6 }} /></div>)}</div>}
            {items && items.length > 0 && <div className="grid g4">{items.map((l, i) => <ListingCard key={l.id} l={l} i={i} to={user ? '/app/sisa/' + l.id : '/masuk'} />)}</div>}
            {items && items.length === 0 && <p className="muted" style={{ textAlign: 'center' }}>Belum ada sisa aktif. Jadilah yang pertama mengunggah sisa produksimu.</p>}
            <Reveal style={{ textAlign: 'center', marginTop: 32 }}><Link to={user ? '/app/jelajahi' : '/masuk'} className="btn sec">{items && items.length === 0 ? 'Unggah sisa pertama' : 'Lihat semua sisa'}</Link></Reveal>
          </div>
        </section>

        <section className="sec" id="faq">
          <div className="wrap" style={{ maxWidth: 760 }}>
            <Reveal className="sec-h"><h2>Pertanyaan umum</h2></Reveal>
            <div className="faq">
              {[['Apakah SisaJadi gratis?', 'Ya. Mendaftar, mengunggah sisa, dan mengajukan request tidak dipungut biaya.'],
                ['Sisa apa saja yang bisa diunggah?', 'Organik (ampas kopi, sisa sayur), tekstil (perca), kemasan (kardus, botol), kayu, dan lainnya.'],
                ['Bagaimana cara dapat Eco Point?', 'Setiap request yang diterima menambah 20 poin untuk pemilik dan peminta. Poin bisa ditukar reward.'],
                ['Bisa masuk dengan Google?', 'Bisa. Pilih "Lanjut dengan Google" di halaman masuk, atau buat akun baru dengan email.']].map(([q, a], i) => (
                <Reveal key={q} delay={i * 0.05}><details className="card"><summary>{q}</summary><p>{a}</p></details></Reveal>))}
            </div>
          </div>
        </section>
      </main>
      <footer className="foot"><div className="wrap">
        <div className="foot-l"><Logo size={16} /><span>© {new Date().getFullYear()} SisaJadi. Circular economy untuk UMKM.</span></div>
        <nav className="foot-links" aria-label="Tautan footer">
          <Link to="/privasi">Kebijakan Privasi</Link>
          <Link to="/tentang">Tentang Kami</Link>
          <a href="#faq">Pertanyaan Umum</a>
          <Link to={user ? '/app/bantuan/hubungi' : '/masuk'}>Hubungi Kami</Link>
        </nav>
      </div></footer>
    </>
  )
}
