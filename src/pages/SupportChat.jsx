import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Send, ShieldCheck, Bot } from 'lucide-react'
import { supabase, fmtTime, toast } from '../supabase'
import { useAuth } from '../auth'
import Topbar from '../components/Topbar'
import { Spinner } from '../components/ui'
import { tanya } from '../bot'

// Isi percakapan dukungan: dipakai pengguna (satu thread miliknya) dan admin (thread pengguna terpilih).
export function SupportThread({ sb, userId, me, asAdmin = false }) {
  const [msgs, setMsgs] = useState(null)
  const [txt, setTxt] = useState('')
  const end = useRef(null)
  const [help, setHelp] = useState([])
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (!asAdmin) sb.from('sj_help').select('*').eq('active', true).order('id').then(({ data }) => setHelp(data || [])) }, [asAdmin])

  useEffect(() => {
    let off = false
    const markRead = () => sb.rpc('sj_support_mark_read', asAdmin ? { p_user: userId } : {})
    let q = sb.from('sj_support_chat').select('*').eq('user_id', userId).order('created_at')
    if (asAdmin) q = q.eq('to_admin', true) // admin hanya melihat pesan yang memang diteruskan
    const muat = () => q.then(({ data }) => { if (!off) { setMsgs(data || []); markRead() } })
    if (asAdmin) muat(); else sb.rpc('sj_support_clear_bot').then(muat, muat) // sisa obrolan dengan asisten dibersihkan
    const ch = sb.channel('support-' + userId + (asAdmin ? '-a' : '-u'))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sj_support_chat', filter: 'user_id=eq.' + userId },
        (p) => { if (asAdmin && !p.new.to_admin) return; setMsgs((m) => (m && m.some((x) => x.id === p.new.id) ? m : [...(m || []), p.new])); if (p.new.sender_id !== me) markRead() })
      // Saat pengguna memilih "Hubungi admin langsung", pesannya yang tertahan di-UPDATE (bukan INSERT): muat ulang agar muncul di sisi admin.
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'sj_support_chat', filter: 'user_id=eq.' + userId }, () => { if (asAdmin) muat() })
      .subscribe()
    return () => { off = true; sb.removeChannel(ch) }
  }, [userId])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs])

  const add = (row) => setMsgs((m) => (m.some((x) => x.id === row.id) ? m : [...m, row]))
  // Asisten otomatis (hanya sisi pengguna): jawaban dibuat server dari artikel Pusat Bantuan.
  // Bila ada jawaban, pesan pengguna ditahan dulu (to_admin=false) sampai ia memilih "Hubungi admin langsung".
  const bot = async (r) => {
    // Catatan "diteruskan ke admin" cukup sekali per 10 menit agar tidak berulang.
    if (r.kind === 'teruskan' && msgs.some((m) => m.from_bot && (m.bot_kind === 'teruskan' || m.bot_kind === 'eskalasi') && Date.now() - new Date(m.created_at) < 600000)) return
    const { data, error } = r.kind === 'data' ? await sb.rpc('sj_support_bot_data', { p_key: r.key }) : await sb.rpc('sj_support_bot_reply', { p_kind: r.kind, p_article: r.article?.id ?? null, p_key: r.key ?? null })
    if (error) toast(error.message); else if (data) add(data)
  }
  // Mode "terhubung admin": 30 menit setelah pengguna memilih Hubungi admin (atau admin membalas), pesan langsung ke admin tanpa asisten.
  const langsung = !asAdmin && (() => {
    for (let i = (msgs || []).length - 1; i >= 0; i--) {
      const m = msgs[i]
      if (m.bot_kind === 'selesai') return false
      if (m.bot_kind === 'eskalasi' || m.from_admin) return Date.now() - new Date(m.created_at) < 1800000
    }
    return false
  })()
  const kirim = async (body) => {
    body = body.trim(); if (!body) return
    const r = asAdmin || langsung ? { kind: null } : tanya(body, help)
    const dijawab = ['jawab', 'mungkin', 'obrolan', 'tidak_tahu', 'data'].includes(r.kind)
    const { data, error } = await sb.from('sj_support_chat').insert({ user_id: userId, sender_id: me, from_admin: asAdmin, body, to_admin: !dijawab }).select().single()
    if (error) { toast(error.message); return false }
    add(data)
    if (r.kind) bot(r)
    return true
  }
  const pilih = async (fn) => {
    if (busy) return
    setBusy(true)
    const { data, error } = await sb.rpc(fn)
    setBusy(false)
    if (error) return toast(error.message)
    if (data) add(data)
    // Selesai: tampilkan salam penutup sebentar, lalu bersihkan obrolan dengan asisten (pesan ke admin tetap ada).
    if (fn === 'sj_support_done') setTimeout(async () => { await sb.rpc('sj_support_clear_bot'); setMsgs((m) => m.filter((x) => x.to_admin !== false)) }, 2500)
  }
  const send = async (e) => {
    e.preventDefault()
    const body = txt; if (!body.trim()) return
    setTxt('')
    if (!(await kirim(body))) setTxt(body)
  }
  if (msgs === null) return <Spinner />
  return (
    <div className="card" style={{ padding: 16 }}>
      <div className="chatbox">
        {msgs.length === 0 && <div className="muted" style={{ textAlign: 'center', margin: 'auto' }}>{asAdmin ? 'Belum ada pesan.' : 'Tulis pertanyaanmu. Asisten otomatis menjawab dulu, lalu admin membalas di sini.'}</div>}
        {msgs.map((m) => {
          const mine = asAdmin ? m.from_admin : !m.from_admin && !m.from_bot
          return (
            <div key={m.id} className={'bubble ' + (mine ? 'me' : 'them')}>
              {!mine && (m.from_bot || !asAdmin) && <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--green)', marginBottom: 2, display: 'flex', gap: 4, alignItems: 'center' }}>{m.from_bot ? <><Bot size={13} />Asisten otomatis</> : 'Admin SisaJadi'}</div>}
              <span style={{ whiteSpace: 'pre-line' }}>{m.body}</span>
              {m.bot_article && !asAdmin && <div style={{ marginTop: 6 }}><Link to={'/app/bantuan/' + m.bot_article} className="link-btn" style={{ margin: 0, padding: 0, width: 'auto', textAlign: 'left' }}>Baca artikel lengkap ›</Link></div>}
              <div style={{ fontSize: 12, opacity: .75, textAlign: 'right', marginTop: 2 }}>{fmtTime(m.created_at)}{mine ? (m.read_at ? ' ✓✓' : ' ✓') : ''}</div>
            </div>)
        })}
        <div ref={end} />
      </div>
      {!asAdmin && !langsung && msgs.length > 0 && ['jawab', 'mungkin', 'tidak_tahu'].includes(msgs[msgs.length - 1].bot_kind) && (
        <div style={{ marginTop: 10 }}>
          {msgs[msgs.length - 1].bot_kind === 'tidak_tahu' && help.length > 0 && <div className="rowflex" style={{ paddingBottom: 6 }}>{help.slice(0, 6).map((h) => <button key={h.id} type="button" className="chip" onClick={() => kirim(h.title)}>{h.title}</button>)}</div>}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn sm" disabled={busy} onClick={() => pilih('sj_support_escalate')}>Hubungi admin langsung</button>
          <button type="button" className="btn sm sec" disabled={busy} onClick={() => pilih('sj_support_done')}>Sudah cukup</button>
          </div>
        </div>
      )}
      {langsung && <div className="muted" style={{ fontSize: 13, marginTop: 8, display: 'flex', gap: 6, alignItems: 'center' }}><ShieldCheck size={14} />Terhubung dengan admin. Pesanmu langsung dikirim ke admin.</div>}
      {!asAdmin && msgs.length === 0 && help.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>Pertanyaan yang sering diajukan</div>
          <div className="rowflex">{help.slice(0, 4).map((h) => <button key={h.id} type="button" className="chip" onClick={() => kirim(h.title)}>{h.title}</button>)}</div>
        </div>
      )}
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
