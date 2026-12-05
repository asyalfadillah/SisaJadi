import { useEffect, useRef, useState } from 'react'
import { Send, ShieldCheck } from 'lucide-react'
import { supabase, fmtTime, toast } from '../supabase'
import { useAuth } from '../auth'
import Topbar from '../components/Topbar'
import { Spinner } from '../components/ui'

// Isi percakapan dukungan: dipakai pengguna (satu thread miliknya) dan admin (thread pengguna terpilih).
export function SupportThread({ sb, userId, me, asAdmin = false }) {
  const [msgs, setMsgs] = useState(null)
  const [txt, setTxt] = useState('')
  const end = useRef(null)

  useEffect(() => {
    let off = false
    const markRead = () => sb.rpc('sj_support_mark_read', asAdmin ? { p_user: userId } : {})
    sb.from('sj_support_chat').select('*').eq('user_id', userId).order('created_at').then(({ data }) => { if (!off) { setMsgs(data || []); markRead() } })
    const ch = sb.channel('support-' + userId + (asAdmin ? '-a' : '-u'))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sj_support_chat', filter: 'user_id=eq.' + userId },
        (p) => { setMsgs((m) => (m && m.some((x) => x.id === p.new.id) ? m : [...(m || []), p.new])); if (p.new.sender_id !== me) markRead() })
      .subscribe()
    return () => { off = true; sb.removeChannel(ch) }
  }, [userId])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs])

  const send = async (e) => {
    e.preventDefault()
    const body = txt.trim(); if (!body) return
    setTxt('')
    const { data, error } = await sb.from('sj_support_chat').insert({ user_id: userId, sender_id: me, from_admin: asAdmin, body }).select().single()
    if (error) { toast(error.message); setTxt(body) } else setMsgs((m) => (m.some((x) => x.id === data.id) ? m : [...m, data]))
  }
  if (msgs === null) return <Spinner />
  return (
    <div className="card" style={{ padding: 16 }}>
      <div className="chatbox">
        {msgs.length === 0 && <div className="muted" style={{ textAlign: 'center', margin: 'auto' }}>{asAdmin ? 'Belum ada pesan.' : 'Ceritakan masalahmu, admin akan membalas di sini.'}</div>}
        {msgs.map((m) => {
          const mine = asAdmin ? m.from_admin : !m.from_admin
          return (
            <div key={m.id} className={'bubble ' + (mine ? 'me' : 'them')}>
              {!mine && !asAdmin && <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--green)', marginBottom: 2 }}>Admin SisaJadi</div>}
              {m.body}
              <div style={{ fontSize: 12, opacity: .75, textAlign: 'right', marginTop: 2 }}>{fmtTime(m.created_at)}{mine ? (m.read_at ? ' ✓✓' : ' ✓') : ''}</div>
            </div>)
        })}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="search" style={{ marginTop: 12 }}>
        <input placeholder={asAdmin ? 'Balas pengguna…' : 'Tulis pesan untuk admin…'} value={txt} onChange={(e) => setTxt(e.target.value)} maxLength={1000} />
        <button className="btn sm" aria-label="Kirim"><Send size={16} /></button>
      </form>
    </div>
  )
}

export default function ChatAdmin() {
  const { user } = useAuth()
  return (
    <>
      <Topbar title="Chat Admin" sub="Sampaikan kendala, admin akan membalas" />
      <div className="muted" style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, margin: '0 0 12px' }}><ShieldCheck size={16} color="#2E7D4F" />Hanya kamu dan admin yang bisa melihat percakapan ini.</div>
      <SupportThread sb={supabase} userId={user.id} me={user.id} />
    </>
  )
}
