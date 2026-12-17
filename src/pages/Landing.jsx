import InstagramLink from '../components/Instagram'
import React from 'react'
import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { motion, useScroll, useTransform, useSpring } from 'framer-motion'
import { ChevronLeft, ChevronRight, Menu, X, Upload, Repeat, Gift, Award, Lightbulb, MapPin, Search, ArrowRight, Heart, Users, Recycle as RIcon, Sprout, Check, Star } from 'lucide-react'
import { Bg, Logo, Reveal, Count, CAT, CatIcon } from '../components/ui'
import ListingCard from '../components/ListingCard'
import { supabase, rupiah } from '../supabase'
import { useAuth } from '../auth'

const SLIDES = [
  ['/hero/slide-1.webp', 'Selamat datang di SisaJadi: platform ekonomi sirkular untuk menjual, mendonasikan, dan menemukan sisa produksi'],
  ['/hero/slide-2.webp', 'Kenapa SisaJadi: lebih ramah lingkungan, bernilai ekonomi, mendukung komunitas, dan cara menggunakannya'],
  ['/hero/slide-3.webp', 'Tim kreatif SisaJadi'],
]
// Slider gambar otomatis (hanya tampil di layar lebar). Berhenti saat disorot kursor atau tab disembunyikan.
function HeroSlider() {
  const [i, setI] = useState(0)
  useEffect(() => {
    // jalan terus: tidak berhenti saat kursor di atasnya, dan tidak bergantung pengaturan animasi OS
    const t = setInterval(() => { if (!document.hidden) setI((x) => (x + 1) % SLIDES.length) }, 2000)
    return () => clearInterval(t)
  }, [i])
  const go = (d) => setI((x) => (x + d + SLIDES.length) % SLIDES.length)
  return (
    <div className="hslider" role="region" aria-roledescription="carousel" aria-label="Sorotan SisaJadi">
      {SLIDES.map(([src, alt], k) => (
        <React.Fragment key={src}>
        <i className={'hs-bgimg' + (k === i ? ' on' : '')} style={{ backgroundImage: 'url(' + src + ')' }} aria-hidden="true" />
        <img src={src} alt={alt} className={k === i ? 'on' : ''} loading={k === 0 ? 'eager' : 'lazy'} decoding="async" aria-hidden={k !== i} />
        </React.Fragment>
      ))}
      <button type="button" className="hs-nav prev" onClick={() => go(-1)} aria-label="Gambar sebelumnya"><ChevronLeft size={22} /></button>
      <button type="button" className="hs-nav next" onClick={() => go(1)} aria-label="Gambar berikutnya"><ChevronRight size={22} /></button>
      <i key={i} className="hs-bar" />
    </div>
  )
}

const n = (v) => Number(v) || 0
// Angka statistik: kerangka abu-abu saat memuat, strip bila gagal, hitung naik bila ada.
const Num = ({ stats, k, suffix, round }) => stats === null ? <span className="skel num-skel" aria-hidden="true" /> : stats === false ? '–' : <Count to={round ? Math.round(n(stats[k])) : n(stats[k])} suffix={suffix} />
const FAQ = [['Apakah SisaJadi gratis?', 'Ya. Mendaftar, mengunggah sisa, dan mengajukan request tidak dipungut biaya.'],
                ['Sisa apa saja yang bisa diunggah?', 'Organik (ampas kopi, sisa sayur), tekstil (perca), kemasan (kardus, botol), kayu, dan lainnya.'],
                ['Bagaimana cara dapat Eco Point?', 'Setiap request yang diterima menambah 20 poin untuk pemilik dan peminta. Poin bisa ditukar reward.'],
                ['Bisa masuk dengan Google?', 'Bisa. Pilih "Lanjut dengan Google" di halaman masuk, atau buat akun baru dengan email.'],
                ['Apa bedanya Jual, Barter, dan Donasi?', 'Jual: sisa dilepas dengan harga. Barter: ditukar dengan sisa lain tanpa uang. Donasi: diberikan gratis kepada yang membutuhkan. Pemilik memilih jenisnya saat mengunggah sisa.'],
                ['Siapa saja yang bisa memakai SisaJadi?', 'UMKM atau siapa pun yang punya sisa produksi bisa menjadi penyedia. Masyarakat umum, pelaku usaha, dan komunitas bisa mencari dan meminta sisa. Satu akun bisa dipakai untuk keduanya.'],
                ['Bagaimana cara mengajukan request?', 'Masuk ke akunmu, buka sisa yang kamu butuhkan, lalu ajukan request. Pemilik akan menerima atau menolak, dan kalian bisa melanjutkan lewat chat.'],
                ['Barangnya diambil sendiri atau dikirim?', 'Keduanya bisa. Saat memesan, pilih Ambil sendiri atau Kurir. Untuk kurir, isi alamat dan ongkir akan dihitung otomatis.'],
                ['Apakah pembayarannya aman?', 'Dana ditahan platform sampai pesanan selesai, baru dicairkan ke penyedia. Saat ini pembayaran masih berjalan dalam mode simulasi, jadi belum ada uang sungguhan yang dipindahkan.'],
                ['Apa itu Premium?', 'Premium menurunkan fee layanan penyedia dan menampilkan lencana Premium di halaman detail sisa-mu. Fitur ini opsional.'],
                ['Lupa kata sandi, bagaimana?', 'Di halaman masuk, pilih Lupa kata sandi lalu masukkan email akunmu. Kami kirim tautan untuk membuat kata sandi baru.'],
                ['Ada pertanyaan lain?', 'Buka menu Bantuan di dalam aplikasi untuk panduan dan chat dengan asisten, atau hubungi kami lewat Instagram @sisajadi_.']]
const links = [['Informasi', '#informasi'], ['Cara Kerja', '#cara-kerja'], ['Dampak', '#dampak'], ['FAQ', '#faq']]

export default function Landing() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [atHero, setAtHero] = useState(true) // menu transparan selama masih di atas hero
  const [faqAll, setFaqAll] = useState(false)
  useEffect(() => {
    const f = () => setAtHero(window.scrollY < window.innerHeight - 90)
    f(); window.addEventListener('scroll', f, { passive: true }); window.addEventListener('resize', f)
    return () => { window.removeEventListener('scroll', f); window.removeEventListener('resize', f) }
  }, [])
  const [stats, setStats] = useState(null) // null = memuat, false = gagal
  const [items, setItems] = useState(null)
  const [rev, setRev] = useState(null)
  const { scrollY } = useScroll()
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
      <motion.header className={'nav' + (atHero ? ' over' : '')} initial={{ y: -80 }} animate={{ y: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }}>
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

      <main id="top" className="lp">
        <section className="hero">
          <HeroSlider />
          <div className="wrap">
            <div className="hero-copy">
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
                [Heart, '#FBE3D6', '#A24A24', 'Nilai ekonomi baru', 'Sisa bisa dijual, ditukar, atau didonasikan. Setiap transaksi memberi Eco Point yang bisa ditukar reward.'],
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
                [Gift, '#FBE3D6', '#A24A24', 'Request & Donasi', 'Ajukan permintaan sisa dan pantau jawaban pemilik.'],
                [Award, '#F7E7A6', '#7A5700', 'Eco Point', 'Kumpulkan poin dari transaksi dan tukar dengan reward.'],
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
            <Reveal><div className="impact">
              <h2 style={{ fontSize: 'clamp(26px,3.6vw,38px)', margin: '14px 0 0' }}>Tercatat di SisaJadi</h2>
              <div className="cnt">
                <div><b><Num stats={stats} k="umkm" /></b><span>UMKM</span></div>
                <div><b><Num stats={stats} k="listings" /></b><span>Sisa aktif</span></div>
                <div><b><Num stats={stats} k="selesai" /></b><span>Transaksi selesai</span></div>
                <div><b><Num stats={stats} k="kg" round /></b><span>Kilogram tercatat</span></div>
              </div>
            </div></Reveal>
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
              {FAQ.slice(0, faqAll ? FAQ.length : 5).map(([q, a], i) => (
                <Reveal key={q} delay={i * 0.05}><details className="card"><summary>{q}</summary><p>{a}</p></details></Reveal>))}
            </div>
            <div className="faq-more"><button type="button" className="btn sec" aria-expanded={faqAll} onClick={() => setFaqAll(!faqAll)}>{faqAll ? 'Lihat sedikit' : `Lihat semua (${FAQ.length})`}</button></div>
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
          <InstagramLink variant="teks" label="Instagram" />
        </nav>
      </div></footer>
    </>
  )
}
