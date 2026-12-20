import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, timeAgo, rpc, toast, rupiah } from '../supabase'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth'
import Topbar from '../components/Topbar'
import { batalkanPesanan, batasBayar } from './UbahPesanan'
import { useLive } from '../live'

export default function Requests() {
  const { user } = useAuth()
  const [sp] = useSearchParams()
  const [tab, setTab] = useState(() => { if (sp.get('tab')) return sp.get('tab'); try { return localStorage.getItem('sj-mode') === 'buyer' ? 'keluar' : 'masuk' } catch { return 'masuk' } })
  const [rows, setRows] = useState({ masuk: null, keluar: null, listing: null })
  const [msg, setMsg] = useState('')
  const [pk, setPk] = useState({})
  const [pay, setPay] = useState({})
  const nav = useNavigate()
  const chat = async (lid, buyer) => { try { nav('/app/chat/' + (await rpc('sj_open_thread', { p_listing: lid, p_buyer: buyer || null }))) } catch (e) { toast(e.message) } }

  const tick = useLive(['sj_requests', 'sj_listings', 'sj_pickups', 'sj_payments'])
  const load = useCallback(async () => {
    const [a, b, c] = await Promise.all([
      supabase.from('sj_requests').select('*, sj_listings!inner(id,title,owner_id,unit)').eq('sj_listings.owner_id', user.id).order('created_at', { ascending: false }),
      supabase.from('sj_requests').select('*, sj_listings(id,title,unit)').eq('requester_id', user.id).order('created_at', { ascending: false }),
      supabase.from('sj_listings').select('*').eq('owner_id', user.id).order('created_at', { ascending: false }),
    ])
    supabase.from('sj_pickups').select('id,request_id,status').then(({ data }) => setPk(Object.fromEntries((data || []).map((p) => [p.request_id, p]))))
    supabase.from('sj_payments').select('id,request_id,status').then(({ data }) => setPay(Object.fromEntries((data || []).map((p) => [p.request_id, p]))))
    setRows({ masuk: a.data || [], keluar: b.data || [], listing: c.data || [] })
  }, [user.id])
  useEffect(() => { load() }, [load, tick])

  const respond = async (id, acc) => {
    const { error } = await supabase.rpc('sj_respond_request', { p_id: id, p_accept: acc })
    setMsg(error ? error.message : acc ? 'Diterima. +20 Eco Point.' : 'Ditolak.'); load()
  }
  const serah = async (id) => { const { error } = await supabase.rpc('sj_confirm_exchange', { p_id: id }); if (error) toast(error.message); else toast('Konfirmasi tersimpan'); load() }
  const batal = async (id) => { if (await batalkanPesanan(id)) load() }
  const list = rows[tab]
  return (
    <>
      <Topbar title="Permintaan" sub="Request masuk, request kamu, dan sisa yang kamu unggah" back={false} />
      <div className="tabs" style={{ maxWidth: 480 }}>
        {[['masuk', 'Masuk'], ['keluar', 'Saya ajukan'], ['listing', 'Sisa saya']].map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}
      </div>
      {msg && <div className="ok">{msg}</div>}
      {list === null ? <div className="spin" /> : list.length === 0 ? <div className="card empty">Belum ada data.</div> :
        list.map((r) => tab === 'listing' ? (
          <Link key={r.id} to={'/app/sisa/' + r.id} className="card list-item"><div><b>{r.title}</b><div className="muted" style={{ fontSize: 14 }}>{r.mode} · {r.quantity} {r.unit} · {timeAgo(r.created_at)}</div></div><span className="tag">{r.status}</span></Link>
        ) : (
          <div key={r.id} className="card list-item">
            <div style={{ minWidth: 0 }}>
              <Link to={'/app/sisa/' + r.sj_listings?.id}><b>{r.sj_listings?.title}</b></Link>
              <div className="muted" style={{ fontSize: 13.5 }}>{r.qty} {r.sj_listings?.unit} · <span className={'tag ' + r.req_type}>{(r.req_type || '').toUpperCase()}</span>{r.req_type === 'Jual' && r.total > 0 ? ' · ' + rupiah(r.total) : ''}</div>
              {r.offer_item && <div style={{ fontSize: 14 }}>Tawaran barter: <b>{r.offer_item}</b>{r.offer_qty ? ` (${r.offer_qty})` : ''}</div>}
              <div style={{ fontSize: 14 }}>{r.message || '(tanpa pesan)'}</div>
              <div className="muted" style={{ fontSize: 13 }}>{timeAgo(r.created_at)}</div>
              {tab === 'keluar' && r.status === 'diterima' && r.req_type === 'Jual' && r.accepted_at && !pay[r.id] && <div style={{ fontSize: 13, color: 'var(--danger)', fontWeight: 600 }}>Bayar sebelum {batasBayar(r.accepted_at)}</div>}
            </div>
            <div className="actions">
              <span className="tag">{r.status}</span>
              {tab === 'keluar' && r.status === 'diterima' && (r.req_type === 'Jual' || r.method === 'Kurir') && (pay[r.id] ? <Link className="btn sm" to={'/app/pembayaran/' + pay[r.id].id}>Lihat Pembayaran</Link> : <Link className="btn sm" to={'/app/bayar/' + r.id}>{r.req_type === 'Jual' ? 'Bayar' : 'Bayar ongkir'}</Link>)}
              {r.status === 'diterima' && r.req_type !== 'Jual' && (r.completed_at ? <span className="tag">Selesai</span> : tab === 'keluar' ? (r.got_requester ? <span className="tag">{r.req_type === 'Barter' ? 'Menunggu penyedia' : 'Menunggu'}</span> : <button className="btn sm" onClick={() => serah(r.id)}>{r.req_type === 'Barter' ? 'Barang sudah kuterima' : 'Donasi sudah kuterima'}</button>) : r.req_type === 'Barter' ? (r.got_owner ? <span className="tag">Menunggu pembeli</span> : <button className="btn sm" onClick={() => serah(r.id)}>Tukaran sudah kuterima</button>) : <span className="tag">Menunggu penerima</span>)}
              {tab === 'keluar' && !pay[r.id] && r.req_type === 'Jual' && ['menunggu', 'diterima'].includes(r.status) && <Link className="btn sm sec" to={'/app/ubah-pesanan/' + r.id}>Ubah</Link>}
              {tab === 'keluar' && !pay[r.id] && ['menunggu', 'diterima'].includes(r.status) && (r.status === 'menunggu' || r.req_type === 'Jual') && <button className="btn sm danger" onClick={() => batal(r.id)}>Batalkan</button>}
              {tab === 'masuk' && pay[r.id] && <span className="tag">Dibayar</span>}
              {r.status === 'diterima' && r.method === 'Kurir' && (pk[r.id] && <Link className="btn sm sec" to={'/app/pickup/' + pk[r.id].id}>Lacak Pengiriman</Link>)}
              <button className="btn sm sec" onClick={() => chat(r.sj_listings?.id, tab === 'masuk' ? r.requester_id : null)}>Chat</button>
              {tab === 'masuk' && r.status === 'menunggu' && <><button className="btn sm" onClick={() => respond(r.id, true)}>Terima</button><button className="btn sm danger" onClick={() => respond(r.id, false)}>Tolak</button></>}
            </div>
          </div>))}
    </>
  )
}
