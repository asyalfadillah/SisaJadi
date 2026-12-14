import InstagramLink from '../components/Instagram'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Bg, Logo } from '../components/ui'
import { supabase } from '../supabase'
import { useAuth } from '../auth'

const STEPS = [
  ['Daftar', 'Buat akun dengan email atau Google.'],
  ['Unggah atau jelajahi', 'Penyedia mengunggah sisa produksi lengkap dengan jumlah, harga, dan lokasi. Pembeli mencari berdasarkan kategori, jenis, dan kota.'],
  ['Request, barter, atau beli', 'Pembeli mengajukan request atau menawarkan barter. Pemilik menerima atau menolak.'],
  ['Selesai dan dapat Eco Point', 'Setelah transaksi selesai, poin masuk dan bisa ditukar reward.'],
]

// Halaman publik "Tentang kami": bisa dibuka tanpa login dan ikut terindeks mesin pencari.
export default function Tentang() {
  const { user } = useAuth()
  const [st, setSt] = useState(null)
  useEffect(() => {
    document.title = 'Tentang Sisa Jadi · Marketplace Sisa Produksi UMKM'
    const m = document.querySelector('meta[name="description"]')
    const old = m?.getAttribute('content')
    m?.setAttribute('content', 'Kenali SisaJadi: platform yang mempertemukan UMKM penghasil sisa produksi dengan pembeli, pengrajin, dan komunitas. Jual, barter, atau donasi.')
    const c = document.querySelector('link[rel="canonical"]')
    const oldC = c?.getAttribute('href')
    c?.setAttribute('href', 'https://sisajadi-web.vercel.app/tentang')
    supabase.rpc('sj_stats').then(({ data }) => setSt(data || null), () => {})
    return () => { if (old) m?.setAttribute('content', old); if (oldC) c?.setAttribute('href', oldC) }
  }, [])
  const nums = st && [[st.umkm, 'UMKM bergabung'], [st.listings, 'Sisa tersedia'], [st.kg != null ? Number(st.kg).toLocaleString('id-ID') + ' kg' : null, 'Sisa tercatat']].filter(([v]) => v != null)
  return (
    <>
      <Bg />
      <main className="wrap" style={{ maxWidth: 760, padding: '28px 20px 64px' }}>
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 20 }} aria-label="Kembali ke beranda">
          <ArrowLeft size={18} /><Logo size={18} />
        </Link>
        <div className="card" style={{ padding: 30, lineHeight: 1.75 }}>
          <h1 style={{ fontSize: 30, margin: '0 0 12px', lineHeight: 1.25 }}>Tentang SisaJadi</h1>
          <p>SisaJadi adalah marketplace circular economy untuk sisa produksi UMKM. Ampas kopi, perca kain, kardus, kayu, dan sisa lain yang biasanya terbuang bisa dijual, ditukar, atau didonasikan kepada pihak yang membutuhkannya.</p>

          <h2 style={{ fontSize: 20, margin: '28px 0 8px' }}>Masalah yang kami lihat</h2>
          <p>Banyak UMKM menghasilkan sisa produksi setiap hari, tetapi tidak tahu harus membuangnya ke mana atau siapa yang membutuhkannya. Di sisi lain, pengrajin, komunitas, dan pelaku usaha kecil mencari bahan baku murah. Keduanya jarang bertemu.</p>

          <h2 style={{ fontSize: 20, margin: '28px 0 8px' }}>Yang kami lakukan</h2>
          <p>SisaJadi menjadi jembatan di antara keduanya. Penyedia mengunggah sisa produksinya, pembeli menemukannya lewat kategori dan lokasi, lalu transaksi dilakukan lewat penjualan, barter, atau donasi. Setiap transaksi memberi Eco Point yang bisa ditukar reward.</p>

          <h2 style={{ fontSize: 20, margin: '28px 0 12px' }}>Cara kerja</h2>
          <ol style={{ paddingLeft: 22, display: 'grid', gap: 10 }}>
            {STEPS.map(([t, d]) => <li key={t}><b>{t}.</b> {d}</li>)}
          </ol>

          {nums && nums.length > 0 && <>
            <h2 style={{ fontSize: 20, margin: '28px 0 12px' }}>SisaJadi saat ini</h2>
            <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
              {nums.map(([v, l]) => <div key={l}><div style={{ fontSize: 28, fontWeight: 800 }}>{v}</div><div className="muted" style={{ fontSize: 14 }}>{l}</div></div>)}
            </div>
          </>}

          <div style={{ marginTop: 32, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link to={user ? '/app' : '/masuk?daftar=1'} className="btn">{user ? 'Buka Aplikasi' : 'Daftar Sekarang'} <ArrowRight size={18} /></Link>
            <Link to="/" className="btn sec">Kembali ke Beranda</Link>
          </div>
          <div className="ig-box">
            <div><b>Ikuti kami di Instagram</b><div className="muted" style={{ fontSize: 14 }}>Kabar terbaru, tips mengolah sisa, dan cerita UMKM.</div></div>
            <InstagramLink />
          </div>
        </div>
      </main>
    </>
  )
}
