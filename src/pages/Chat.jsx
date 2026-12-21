import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Search, Send, MessageCircle, Bell, Store, Headset, Trash2, ImagePlus } from 'lucide-react'
import { supabase, timeAgo, fmtTime, rpc, toast } from '../supabase'
import { useAuth } from '../auth'
import Topbar from '../components/Topbar'
import { Seg, Empty, Spinner } from '../components/ui'
import { useLive } from '../live'
import { useSupportUnread, refreshUnread } from '../unread'

export function ChatList({ initial = 'pesan' }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const [tab, setTab] = useState(initial)
  const [q, setQ] = useState('')
  const [flt, setFlt] = useState('Semua')
  const [threads, setThreads] = useState(null)
  const [notes, setNotes] = useState(null)
  const [ntab, setNtab] = useState('Semua')
  const [peers, setPeers] = useState({})
  const [clears, setClears] = useState({})
  const tick = useLive(['sj_threads', 'sj_notifications', 'sj_messages'])
  const adminNew = useSupportUnread()

  useEffect(() => {
    supabase.from('sj_threads').select('*, sj_listings(title,owner_name)').order('last_message_at', { ascending: false })
      .then(async ({ data }) => {
        setThreads(data || [])
        const ids = [...new Set((data || []).map((t) => (t.seller_id === user.id ? t.buyer_id : t.seller_id)))]
        const out = {}; await Promise.all(ids.map(async (id) => { try { out[id] = await rpc('sj_peer_name', { p_uid: id }) } catch { /* abaikan */ } })); setPeers(out)
      })
    supabase.from('sj_thread_clears').select('thread_id,cleared_at').then(({ data }) => setClears(Object.fromEntries((data || []).map((c) => [c.thread_id, c.cleared_at]))))
    supabase.from('sj_notifications').select('*').order('created_at', { ascending: false }).limit(60)
      .then(({ data }) => setNotes(data || []))
  }, [tick])

  const openNote = async (n) => {
    if (!n.read) { await supabase.from('sj_notifications').update({ read: true }).eq('id', n.id); setNotes((x) => x.map((y) => (y.id === n.id ? { ...y, read: true } : y))); refreshUnread() }
    if (n.link) nav(n.link)
  }
  const readAll = async () => {
    await supabase.from('sj_notifications').update({ read: true }).eq('user_id', user.id).eq('read', false)
    setNotes((x) => x.map((y) => ({ ...y, read: true }))); refreshUnread(); toast('Semua notifikasi dibaca')
  }
  const hapusSemua = async () => {
    if (!window.confirm('Hapus semua chat dari daftar Anda? Riwayat pesan hilang hanya di sisi Anda; lawan bicara tetap menyimpannya. Chat muncul lagi bila ada pesan baru.')) return
    try {
      await rpc('sj_clear_chats')
      const nowIso = new Date().toISOString()
      setClears(Object.fromEntries((threads || []).map((t) => [t.id, nowIso])))
      refreshUnread(); toast('Semua chat dihapus')
    } catch (er) { toast(er.message) }
  }
  const th = (threads || []).filter((t) => {
    if (clears[t.id] && new Date(t.last_message_at || 0) <= new Date(clears[t.id])) return false
    if (flt === 'Request' && t.kind !== 'Request') return false
    if (flt === 'Barter' && t.kind !== 'Barter') return false
    if (flt === 'Langsung' && t.kind !== 'Langsung') return false
    return !q || (t.sj_listings?.title || '').toLowerCase().includes(q.toLowerCase())
  })
  const nt = (notes || []).filter((n) => ntab === 'Semua' || (ntab === 'Permintaan' ? n.kind === 'permintaan' : n.kind !== 'permintaan'))
  const unread = (notes || []).filter((n) => !n.read).length

  return (
    <>
      <Topbar title="Pesan" sub="Chat dan notifikasi" back={false} />
      <Seg value={tab} onChange={setTab} options={[['pesan', 'Pesan'], ['notif', 'Notifikasi' + (unread ? ` (${unread})` : '')]]} style={{ maxWidth: 420 }} />
      {tab === 'pesan' ? (
        <>
          <div className="search"><Search size={20} color="#2E7D4F" /><input placeholder="Cari chat…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <Link to="/app/umkm" className="btn block" style={{ marginTop: 10 }}><Store size={18} />Chat dengan UMKM</Link>
          <Link to="/app/bantuan/chat" className="btn sec block" style={{ marginTop: 10 }}><Headset size={18} />Chat Admin (ada kendala?){adminNew > 0 && <span className="tag" style={{ marginLeft: 8 }}>{adminNew} balasan baru</span>}</Link>
          <div className="rowflex" style={{ marginTop: 10 }}>{['Semua', 'Request', 'Barter', 'Langsung'].map((c) => <button key={c} className={'chip' + (flt === c ? ' on' : '')} onClick={() => setFlt(c)}>{c}</button>)}</div>
          {th.length > 0 && <button className="btn sm sec" style={{ marginTop: 10 }} onClick={hapusSemua}><Trash2 size={16} />Hapus semua chat</button>}
          {threads === null ? <Spinner /> : th.length === 0 ? <Empty icon={MessageCircle} title="Belum ada chat" text="Mulai chat dari halaman detail sisa atau pilih UMKM." /> :
            th.map((t) => (
              <Link key={t.id} to={'/app/chat/' + t.id} className="card list-item" style={{ flexWrap: 'nowrap' }}>
                <div className="avatar">{(peers[t.seller_id === user.id ? t.buyer_id : t.seller_id] || t.sj_listings?.owner_name || '?')[0]}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{peers[t.seller_id === user.id ? t.buyer_id : t.seller_id] || (t.seller_id === user.id ? 'Pembeli' : t.sj_listings?.owner_name)}</b><div style={{ fontSize: 13, color: 'var(--green)' }}>{t.sj_listings?.title || 'Chat langsung'}</div>
                  <div className="muted" style={{ fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.last_body || 'Belum ada pesan'}</div>
                </div>
                <span className="muted" style={{ fontSize: 13 }}>{timeAgo(t.last_message_at)}</span>
              </Link>))}
        </>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="rowflex">{['Semua', 'Permintaan', 'Sistem'].map((c) => <button key={c} className={'chip' + (ntab === c ? ' on' : '')} onClick={() => setNtab(c)}>{c}</button>)}</div>
            {unread > 0 && <button className="btn sm sec" onClick={readAll}>Tandai dibaca</button>}
          </div>
          {notes === null ? <Spinner /> : nt.length === 0 ? <Empty icon={Bell} title="Belum ada notifikasi" /> :
            nt.map((n) => (
              <div key={n.id} className="card list-item" style={{ cursor: 'pointer', borderLeft: n.read ? 'none' : '4px solid var(--green)' }} onClick={() => openNote(n)}>
                <div style={{ flex: 1, minWidth: 0 }}><b>{n.title}</b><div style={{ fontSize: 14 }}>{n.body}</div></div>
                <span className="muted" style={{ fontSize: 13 }}>{timeAgo(n.created_at)}</span>
              </div>))}
        </>
      )}
    </>
  )
}
export const Notifikasi = () => <ChatList initial="notif" />

const kecilkan = (file) => new Promise((res, rej) => {
  const img = new Image(), u = URL.createObjectURL(file)
  img.onload = () => {
    URL.revokeObjectURL(u)
    const k = Math.min(1, 1280 / Math.max(img.width, img.height))
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    c.toBlob((b) => (b ? res(b) : rej(new Error('gagal'))), 'image/jpeg', 0.8)
  }
  img.onerror = () => { URL.revokeObjectURL(u); rej(new Error('format')) }
  img.src = u
})
const uuid = () => crypto.randomUUID()

// Gambar chat disimpan privat; ditampilkan lewat tautan bertanda tangan (berlaku 1 jam).
function ChatImg({ path }) {
  const [url, setUrl] = useState(null)
  const [bad, setBad] = useState(false)
  useEffect(() => {
    let off = false
    supabase.storage.from('chat-images').createSignedUrl(path, 3600).then(({ data, error }) => { if (off) return; if (error || !data) setBad(true); else setUrl(data.signedUrl) })
    return () => { off = true }
  }, [path])
  if (bad) return <i style={{ opacity: .75 }}>Gambar tidak bisa dimuat</i>
  if (!url) return <div style={{ width: 200, height: 140, borderRadius: 10, background: 'rgba(0,0,0,.08)' }} aria-label="Memuat gambar" />
  return <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt="Gambar kiriman" loading="lazy" style={{ display: 'block', maxWidth: 'min(240px, 100%)', maxHeight: 280, borderRadius: 10 }} /></a>
}

export function ChatRoom() {
  const { id } = useParams()
  const { user } = useAuth()
  const [t, setT] = useState(null)
  const [msgs, setMsgs] = useState([])
  const [txt, setTxt] = useState('')
  const end = useRef(null)
  const [peer, setPeer] = useState('')
  const [typing, setTyping] = useState(false)
  const chRef = useRef(null)
  const tmo = useRef(null)
  const [edit, setEdit] = useState(null)

  useEffect(() => {
    supabase.from('sj_threads').select('*, sj_listings(id,title,owner_name)').eq('id', id).maybeSingle().then(({ data }) => { setT(data || false); if (data) rpc('sj_peer_name', { p_uid: data.seller_id === user.id ? data.buyer_id : data.seller_id }).then(setPeer).catch(() => {}) })
    supabase.from('sj_messages').select('*').eq('thread_id', id).order('created_at').then(({ data }) => setMsgs(data || []))
    const markRead = () => Promise.resolve(supabase.rpc('sj_mark_read', { p_thread: Number(id) })).then(() => refreshUnread()).catch(() => {})
    markRead()
    const ch = supabase.channel('thread-' + id, { config: { broadcast: { self: false } } })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'sj_messages', filter: 'thread_id=eq.' + id },
        (p) => { setMsgs((m) => (m.some((x) => x.id === p.new.id) ? m : [...m, p.new])); if (p.new.sender_id !== user.id) { setTyping(false); markRead() } })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'sj_messages', filter: 'thread_id=eq.' + id },
        (p) => setMsgs((m) => m.map((x) => (x.id === p.new.id ? { ...x, ...p.new } : x))))
      .on('broadcast', { event: 'typing' }, (p) => { if (p.payload?.uid !== user.id) { setTyping(true); clearTimeout(tmo.current); tmo.current = setTimeout(() => setTyping(false), 2500) } })
      .subscribe()
    chRef.current = ch
    const onVis = () => { if (!document.hidden) markRead() }
    document.addEventListener('visibilitychange', onVis)
    return () => { clearTimeout(tmo.current); document.removeEventListener('visibilitychange', onVis); supabase.removeChannel(ch) }
  }, [id])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [msgs, typing])

  const send = async (e) => {
    e.preventDefault()
    const body = txt.trim(); if (!body) return
    setTxt('')
    const { data, error } = await supabase.from('sj_messages').insert({ thread_id: Number(id), sender_id: user.id, body }).select().single()
    if (error) { toast(error.message); setTxt(body) } else setMsgs((m) => (m.some((x) => x.id === data.id) ? m : [...m, data]))
  }
  const [kirimGbr, setKirimGbr] = useState(false)
  const pilihGambar = async (e) => {
    const fl = e.target.files?.[0]; e.target.value = ''
    if (!fl || kirimGbr) return
    if (!fl.type.startsWith('image/')) { toast('Pilih berkas gambar (JPG, PNG, atau WEBP)'); return }
    setKirimGbr(true)
    let path = null
    try {
      const blob = await kecilkan(fl).catch(() => { throw new Error('Format gambar ini tidak bisa dibaca') })
      if (blob.size > 1500000) throw new Error('Gambar terlalu besar')
      path = id + '/' + user.id + '/' + uuid() + '.jpg'
      const up = await supabase.storage.from('chat-images').upload(path, blob, { contentType: 'image/jpeg' })
      if (up.error) throw new Error('Gagal mengunggah gambar')
      const body = txt.trim() || '📷 Foto'
      const { data, error } = await supabase.from('sj_messages').insert({ thread_id: Number(id), sender_id: user.id, body, image_path: path }).select().single()
      if (error) { await supabase.storage.from('chat-images').remove([path]); throw new Error(error.message) }
      setTxt(''); setMsgs((m) => (m.some((x) => x.id === data.id) ? m : [...m, data]))
    } catch (er) { toast(er.message) }
    setKirimGbr(false)
  }
  const saveEdit = async (e) => {
    e.preventDefault(); const body = edit.text.trim(); if (!body) return
    try { await rpc('sj_edit_message', { p_id: edit.id, p_body: body }); setMsgs((m) => m.map((x) => (x.id === edit.id ? { ...x, body, edited_at: new Date().toISOString() } : x))); setEdit(null) } catch (er) { toast(er.message) }
  }
  const delMsg = async (m) => {
    if (!window.confirm('Hapus pesan ini untuk semua orang di chat?')) return
    try { await rpc('sj_delete_message', { p_id: m.id }); if (m.image_path) supabase.storage.from('chat-images').remove([m.image_path]); setMsgs((x) => x.map((y) => (y.id === m.id ? { ...y, body: 'Pesan dihapus', image_path: null, deleted_at: new Date().toISOString() } : y))) } catch (er) { toast(er.message) }
  }
  if (t === null) return <Spinner />
  if (t === false) return <Empty icon={MessageCircle} title="Chat tidak ditemukan" />
  return (
    <>
      <Topbar title={peer || t.sj_listings?.owner_name || 'Chat'} sub={t.sj_listings?.title} />
      <div className="card" style={{ padding: 16 }}>
        <div className="chatbox">
          {msgs.length === 0 && <div className="muted" style={{ textAlign: 'center', margin: 'auto' }}>Belum ada pesan. Sapa dulu</div>}
          {msgs.map((m) => {
            const mine = m.sender_id === user.id, gone = !!m.deleted_at
            return (
              <div key={m.id} className={'bubble ' + (mine ? 'me' : 'them')}>
                {edit?.id === m.id ? (
                  <form onSubmit={saveEdit} style={{ display: 'grid', gap: 6 }}>
                    <input className="input" autoFocus maxLength={1000} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} style={{ color: 'var(--ink)' }} />
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <button type="button" className="btn sm sec" onClick={() => setEdit(null)}>Batal</button>
                      <button className="btn sm" style={{ background: '#fff', color: 'var(--green)' }}>Simpan</button>
                    </div>
                  </form>
                ) : gone ? <i style={{ opacity: .75 }}>Pesan ini dihapus</i> : <>{m.image_path && <ChatImg path={m.image_path} />}{!(m.image_path && m.body === '📷 Foto') && <div>{m.body}</div>}</>}
                {edit?.id !== m.id && (
                  <div style={{ fontSize: 13, opacity: .75, textAlign: 'right', marginTop: 2, display: 'flex', justifyContent: 'flex-end', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    {mine && !gone && <>
                      <button type="button" className="msg-act" onClick={() => setEdit({ id: m.id, text: m.body })}>Ubah</button>
                      <button type="button" className="msg-act" onClick={() => delMsg(m)}>Hapus</button>
                    </>}
                    <span>{m.edited_at && !gone ? 'diubah · ' : ''}{fmtTime(m.created_at)}{mine && !gone ? (m.read_at ? ' ✓✓' : ' ✓') : ''}</span>
                  </div>)}
              </div>)
          })}
          {typing && <div className="bubble them muted" style={{ fontStyle: 'italic' }}>{peer || 'Lawan bicara'} sedang mengetik…</div>}
          <div ref={end} />
        </div>
        <form onSubmit={send} className="search" style={{ marginTop: 12 }}>
          <label className="btn sm sec" aria-label="Kirim gambar" style={{ cursor: kirimGbr ? 'wait' : 'pointer', opacity: kirimGbr ? .6 : 1 }}>
            <ImagePlus size={16} /><input type="file" accept="image/*" hidden disabled={kirimGbr} onChange={pilihGambar} />
          </label>
          <input placeholder="Tulis pesan…" value={txt} onChange={(e) => { setTxt(e.target.value); chRef.current?.send({ type: 'broadcast', event: 'typing', payload: { uid: user.id } }) }} maxLength={1000} />
          <button className="btn sm" aria-label="Kirim"><Send size={16} /></button>
        </form>
      </div>
    </>
  )
}
