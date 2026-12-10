import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Bg, Logo } from '../components/ui'
import { supabase } from '../supabase'

// Kebijakan privasi yang bisa dibuka tanpa login (teks diambil dari sj_content, bisa diubah admin).
export default function PrivasiPublik() {
  const [text, setText] = useState(null)
  useEffect(() => {
    document.title = 'Kebijakan Privasi · Sisa Jadi'
    supabase.from('sj_content').select('value').eq('key', 'privacy').maybeSingle()
      .then(({ data }) => setText(data?.value || ''), () => setText(''))
  }, [])
  return (
    <>
      <Bg />
      <main className="wrap" style={{ maxWidth: 720, padding: '28px 20px 60px' }}>
        <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 20 }} aria-label="Kembali ke beranda">
          <ArrowLeft size={18} /><Logo size={18} />
        </Link>
        <div className="card" style={{ padding: 28, lineHeight: 1.7 }}>
          <h1 style={{ fontSize: 28, margin: '0 0 14px' }}>Kebijakan Privasi</h1>
          {text === null
            ? <div aria-busy="true" style={{ display: 'grid', gap: 10 }}>{[90, 100, 70].map((w) => <i key={w} className="skel" style={{ display: 'block', height: 14, width: w + '%', borderRadius: 7 }} />)}</div>
            : <div style={{ whiteSpace: 'pre-line' }}>{text || 'Kebijakan privasi belum tersedia.'}</div>}
        </div>
      </main>
    </>
  )
}
