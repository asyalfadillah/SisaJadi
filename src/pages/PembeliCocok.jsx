import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MessageCircle, Users, ChevronDown } from 'lucide-react'
import { supabase, toast, rupiah } from '../supabase'
import { useAuth } from '../auth'
import { useLive } from '../live'
import Topbar from '../components/Topbar'
import { Empty, Spinner } from '../components/ui'

const skorStyle = (s) => ({ background: s >= 80 ? '#2E7D4F' : s >= 65 ? '#E3F1E6' : '#F7E7A6', color: s >= 80 ? '#fff' : s >= 65 ? '#2E7D4F' : '#8A6400' })

function Leads({ id }) {
  const nav = useNavigate()
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState(null)
  useEffect(() => { let off = false; supabase.rpc('sj_listing_leads', { p_listing: id }).then(({ data, error }) => { if (!off) { if (error) toast(error.message); setRows(data || []) } }); return () => { off = true } }, [id])
  const chat = async (u) => {
    if (busy) return
    setBusy(u.want_id)
    try { const { data, error } = await supabase.rpc('sj_open_direct_chat', { p_seller: u.user_id }); if (error) throw error; nav('/app/chat/' + data) } catch (e) { toast(e.message || 'Gagal membuka chat'); setBusy(null) }
  }
  if (rows === null) return <Spinner />
  if (rows.length === 0) return <div className="muted" style={{ padding: '8px 0', fontSize: 14 }}>Belum ada pembeli yang cocok.</div>
  return rows.map((u) => (
    <div key={u.want_id} className="list-item" style={{ flexWrap: 'nowrap', borderTop: '1px solid #0001', padding: '10px 0' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>{u.name}</b>{u.city && <span className="muted"> · {u.city}</span>}
        <div style={{ fontSize: 14 }}>Mencari <b>{u.item}</b>{u.qty ? ', ' + Number(u.qty).toLocaleString('id-ID') + ' ' + (u.unit || '') : ''}{u.max_price != null ? ', maks ' + rupiah(u.max_price) : ''}</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>{(u.reasons || []).map((r) => <span key={r} className="tag">{r}</span>)}</div>
      </div>
      <span className="tag" style={{ ...skorStyle(u.score), fontWeight: 700, flex: 'none' }}>{u.score}%</span>
      <button className="btn sm" disabled={busy === u.want_id} onClick={() => chat(u)}><MessageCircle size={16} />Chat</button>
    </div>
  ))
}

export default function PembeliCocok() {
  const { user } = useAuth()
  const [rows, setRows] = useState(null)
  const [counts, setCounts] = useState({})
  const [open, setOpen] = useState(null)
  const tick = useLive(['sj_wants', 'sj_listings'])
  useEffect(() => {
    let off = false
    Promise.all([
      supabase.from('sj_listings').select('id,title,quantity,unit,mode,price').eq('owner_id', user.id).eq('status', 'aktif').order('created_at', { ascending: false }),
      supabase.rpc('sj_lead_counts'),
    ]).then(([a, b]) => { if (off) return; if (a.error) toast(a.error.message); setRows(a.data || []); setCounts(b.data || {}) })
    return () => { off = true }
  }, [user.id, tick])
  return (
    <>
      <Topbar title="Pembeli Cocok" sub="Pembeli yang kebutuhannya sesuai dengan sisamu" />
      <div style={{ maxWidth: 720 }}>
        {rows === null ? <Spinner /> : rows.length === 0 ? <Empty icon={Users} title="Belum ada sisa aktif" text="Unggah sisa produksimu, lalu pembeli yang cocok muncul di sini." /> :
          [...rows].sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0)).map((l) => (
            <div key={l.id} className="card" style={{ marginBottom: 10 }}>
              <button onClick={() => setOpen(open === l.id ? null : l.id)} disabled={!counts[l.id]} style={{ all: 'unset', cursor: counts[l.id] ? 'pointer' : 'default', display: 'flex', alignItems: 'center', gap: 10, width: '100%' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ display: 'block' }}>{l.title}</b>
                  <span className="muted" style={{ fontSize: 14 }}>{Number(l.quantity).toLocaleString('id-ID')} {l.unit} · {l.mode === 'Jual' ? rupiah(l.price) : l.mode}</span>
                </div>
                <span className="tag" style={counts[l.id] ? { background: '#2E7D4F', color: '#fff' } : undefined}>{counts[l.id] ? counts[l.id] + ' pembeli cocok' : 'Belum ada'}</span>
                {counts[l.id] > 0 && <ChevronDown size={18} style={{ transform: open === l.id ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />}
              </button>
              {open === l.id && <div style={{ marginTop: 10 }}><Leads id={l.id} /></div>}
            </div>))}
      </div>
    </>
  )
}
