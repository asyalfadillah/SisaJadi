import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'

// Kisi pintasan fitur. Item pertama langsung terlihat, sisanya dibuka lewat tombol.
// item: [Ikon, warna latar, warna ikon, judul, tujuan]
export default function Pintasan({ items, awal = 8, style }) {
  const [semua, setSemua] = useState(false)
  const tampil = semua ? items : items.slice(0, awal)
  return (
    <div className="card pintasan" style={style}>
      <div className="qmenu all">
        {tampil.map(([I, bg, fg, t, to]) => <Link key={t} to={to}><span style={{ background: bg }}><I size={24} color={fg} /></span>{t}</Link>)}
      </div>
      {items.length > awal && (
        <button type="button" className="pint-more" onClick={() => setSemua((v) => !v)} aria-expanded={semua}>
          {semua ? 'Tampilkan lebih sedikit' : `Semua fitur (${items.length})`}
          <ChevronDown size={16} style={{ transform: semua ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
        </button>
      )}
    </div>
  )
}
