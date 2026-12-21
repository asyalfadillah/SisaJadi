import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
export default function Topbar({ title, sub, back = true }) {
  const nav = useNavigate()
  const loc = useLocation()
  // Dibuka langsung dari notifikasi / tautan: tidak ada halaman sebelumnya di riwayat aplikasi.
  const kembali = () => {
    if (loc.key !== 'default') { nav(-1); return }
    nav(/^\/app\/chat\/[^/]+/.test(loc.pathname) ? '/app/chat' : '/app', { replace: true })
  }
  return (
    <div className="topbar">
      {back && <button className="back" onClick={kembali} aria-label="Kembali"><ChevronLeft size={20} /></button>}
      <div><h1>{title}</h1>{sub && <div className="muted" style={{ fontSize: 14 }}>{sub}</div>}</div>
    </div>
  )
}
