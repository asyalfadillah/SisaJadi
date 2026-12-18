import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, MessageCircle, Store, Star } from 'lucide-react'
import { supabase, toast } from '../supabase'
import Topbar from '../components/Topbar'
import { Empty, Spinner } from '../components/ui'
import { useLive } from '../live'
import { VerifiedBadge } from '../components/Trust'

// Daftar UMKM yang ada di data; bisa langsung dichat tanpa harus lewat sisa tertentu.
export default function Umkm() {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [qq, setQq] = useState('')
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState(null)
  const tick = useLive(['sj_listings', 'sj_profiles', 'sj_reviews'])
  useEffect(() => {
    const t = setTimeout(() => setQq(q.trim()), 300)
    return () => clearTimeout(t)
  }, [q])
  useEffect(() => {
    let off = false
    supabase.rpc('sj_umkm_directory', { p_q: qq }).then(({ data, error }) => { if (!off) { if (error) toast(error.message); setRows(data || []) } })
    return () => { off = true }
  }, [qq, tick])
  const chat = async (u) => {
    if (busy) return
    setBusy(u.id)
    try { const { data, error } = await supabase.rpc('sj_open_direct_chat', { p_seller: u.id }); if (error) throw error; nav('/app/chat/' + data) } catch (e) { toast(e.message || 'Gagal membuka chat'); setBusy(null) }
  }
  return (
    <>
      <Topbar title="UMKM" sub="Chat langsung dengan penyedia sisa" />
      <div className="search"><Search size={20} color="#2E7D4F" /><input placeholder="Cari nama UMKM atau kota…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div style={{ marginTop: 12 }}>
        {rows === null ? <Spinner /> : rows.length === 0 ? <Empty icon={Store} title="UMKM tidak ditemukan" text={qq ? 'Coba kata kunci lain.' : 'Belum ada UMKM lain yang terdaftar.'} /> :
          rows.map((u) => (
            <div key={u.id} className="card list-item" style={{ flexWrap: 'nowrap' }}>
              <div className="avatar">{(u.name || '?')[0].toUpperCase()}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.name}{u.verified && <> <VerifiedBadge size={15} /></>}</b>
                <div className="muted" style={{ fontSize: 14 }}>{[u.business_type, u.city].filter(Boolean).join(' · ') || 'UMKM'}</div>
                <div style={{ fontSize: 13.5, display: 'flex', gap: 10, alignItems: 'center', marginTop: 2 }}>
                  <Link to={'/app/jelajahi?q=' + encodeURIComponent(u.name)} className="link-btn" style={{ margin: 0, padding: 0, width: "auto", textAlign: "left" }}>{u.aktif} sisa aktif</Link>
                  {u.rating != null && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}><Star size={13} fill="#E0A100" color="#E0A100" />{u.rating}</span>}
                </div>
              </div>
              <button className="btn sm" disabled={busy === u.id} onClick={() => chat(u)}><MessageCircle size={16} />{busy === u.id ? '…' : 'Chat'}</button>
            </div>))}
      </div>
    </>
  )
}
