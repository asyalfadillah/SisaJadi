import { useCallback, useEffect, useState } from 'react'
import { MessageCircle, Trash2 } from 'lucide-react'
import { timeAgo, toast } from '../supabase'
import { SupportThread } from './SupportChat'
import { useLive } from '../live'

// Kotak masuk chat dukungan untuk admin: daftar pengguna yang pernah menulis, lalu balas di sini.
export default function AdminChat({ sb, me, users, flash }) {
  const say = flash || toast
  const [rows, setRows] = useState(null)
  const [sel, setSel] = useState(null)
  const tick = useLive(['sj_support_chat'], sb)
  const load = useCallback(async () => {
    const { data } = await sb.from('sj_support_chat').select('user_id,from_admin,body,created_at,read_at,to_admin').eq('to_admin', true).order('created_at', { ascending: false }).limit(500)
    const m = new Map()
    for (const r of data || []) {
      const c = m.get(r.user_id) || { user_id: r.user_id, last: r, unread: 0 }
      if (!r.from_admin && !r.read_at) c.unread++
      m.set(r.user_id, c)
    }
    setRows([...m.values()])
  }, [sb])
  useEffect(() => { load() }, [load, tick])
  const hapus = async (id) => {
    if (!confirm('Hapus seluruh percakapan ini? Pesan hilang juga dari sisi pengguna dan tidak bisa dikembalikan.')) return
    const { error } = await sb.rpc('sj_admin_clear_support', { p_user: id })
    if (error) return say(error.message)
    say('Chat dihapus'); setSel(null); load()
  }
  const nm = (id) => { const u = users.find((x) => x.id === id); return u?.full_name || u?.name || u?.email || id.slice(0, 8) }

  if (sel) return (
    <>
      <button className="btn sm sec" onClick={() => { setSel(null); load() }} style={{ marginBottom: 12 }}>← Semua chat</button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <h3 style={{ margin: 0, flex: 1 }}>{nm(sel)}</h3>
        <button className="btn sm sec" onClick={() => hapus(sel)}><Trash2 size={15} />Hapus chat</button>
      </div>
      <SupportThread sb={sb} userId={sel} me={me} asAdmin />
    </>
  )
  if (rows === null) return null
  if (!rows.length) return <div className="card empty"><MessageCircle /> Belum ada chat dari pengguna.</div>
  return rows.map((c) => (
    <div key={c.user_id} className="card list-item" style={{ cursor: 'pointer', borderLeft: c.unread ? '4px solid var(--green)' : 'none' }} onClick={() => setSel(c.user_id)}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>{nm(c.user_id)}</b>{c.unread > 0 && <span className="tag" style={{ marginLeft: 8 }}>{c.unread} baru</span>}
        <div className="muted" style={{ fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.last.from_admin ? 'Kamu: ' : ''}{c.last.body}</div>
      </div>
      <span className="muted" style={{ fontSize: 13 }}>{timeAgo(c.last.created_at)}</span>
    </div>))
}
