import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRing, Trash2, Pause, Play, ChevronRight } from 'lucide-react'
import { supabase, toast, CATEGORIES, rupiah } from '../supabase'
import { useAuth } from '../auth'
import Topbar from '../components/Topbar'
import { Seg, Empty, Spinner } from '../components/ui'
import { statusPush } from '../push'

const MODES = [['', 'Semua'], ['Jual', 'Jual'], ['Barter', 'Barter'], ['Donasi', 'Donasi']]

export default function Pantau() {
  const { user } = useAuth()
  const [rows, setRows] = useState(null)
  const [cocok, setCocok] = useState({})
  const [kata, setKata] = useState('')
  const [mode, setMode] = useState('')
  const [kat, setKat] = useState('')
  const [busy, setBusy] = useState(false)
  const [push, setPush] = useState('aktif')

  const muat = useCallback(async () => {
    const [{ data }, { data: m }] = await Promise.all([
      supabase.from('sj_wants').select('id,item,mode,category,active,created_at').order('created_at', { ascending: false }),
      supabase.rpc('sj_my_matches'),
    ])
    setRows(data || [])
    const peta = {}
    for (const x of m || []) peta[x.want.id] = x.matches || []
    setCocok(peta)
  }, [])
  useEffect(() => { muat() }, [muat])
  useEffect(() => { statusPush().then(setPush) }, [])

  const tambah = async (e) => {
    e.preventDefault()
    const item = kata.trim().replace(/\s+/g, ' ')
    if (item.length < 2) return toast('Tulis kata kunci minimal 2 huruf')
    setBusy(true)
    const { error } = await supabase.from('sj_wants').insert({ user_id: user.id, item, mode: mode || null, category: kat || null })
    setBusy(false)
    if (error) return toast(error.message)
    setKata(''); setMode(''); setKat(''); toast('Kata kunci disimpan'); muat()
  }
  const hapus = async (id) => {
    const { error } = await supabase.from('sj_wants').delete().eq('id', id)
    if (error) return toast(error.message)
    setRows((r) => r.filter((x) => x.id !== id))
  }
  const jeda = async (w) => {
    const { error } = await supabase.from('sj_wants').update({ active: !w.active }).eq('id', w.id)
    if (error) return toast(error.message)
    muat()
  }

  return (
    <>
      <Topbar title="Pantau Sisa" sub="Dikabari saat ada sisa baru yang cocok" />
      {push !== 'aktif' && push !== 'tidak-didukung' && (
        <Link to="/app/pengaturan/notifikasi" className="card pantau-tip"><BellRing size={20} color="#2E7D4F" /><span>Aktifkan <b>notifikasi HP</b> agar kamu dikabari walau aplikasi tertutup.</span><ChevronRight size={18} /></Link>
      )}
      <form className="card pantau-form" onSubmit={tambah}>
        <label htmlFor="pantau-kata"><b>Kata kunci</b></label>
        <input id="pantau-kata" className="input" value={kata} maxLength={80} placeholder="Contoh: ampas kopi, perca kain, kardus" onChange={(e) => setKata(e.target.value)} />
        <div className="pantau-opsi">
          <div><span className="muted">Jenis</span><Seg value={mode} onChange={setMode} options={MODES} /></div>
          <div><label className="muted" htmlFor="pantau-kat">Kategori (opsional)</label>
            <select id="pantau-kat" className="input" value={kat} onChange={(e) => setKat(e.target.value)}>
              <option value="">Semua kategori</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select></div>
        </div>
        <button className="btn" disabled={busy}>{busy ? 'Menyimpan…' : 'Pantau kata kunci ini'}</button>
        <p className="muted" style={{ fontSize: 13, margin: 0 }}>Maksimal 5 kata kunci aktif. Notifikasi hanya dikirim sekali per sisa.</p>
      </form>

      {rows === null ? <Spinner /> : rows.length === 0 ? <Empty icon={BellRing} title="Belum ada kata kunci" text="Tambahkan satu di atas, nanti kamu dikabari saat ada sisa baru yang cocok." /> : (
        <div className="pantau-list">
          {rows.map((w) => (
            <div key={w.id} className={'card pantau-item' + (w.active ? '' : ' off')}>
              <div className="pantau-head">
                <div style={{ minWidth: 0 }}>
                  <b>{w.item}</b>
                  <div className="muted" style={{ fontSize: 13 }}>{w.mode || 'Semua jenis'} · {w.category || 'Semua kategori'}{!w.active && ' · dijeda'}</div>
                </div>
                <button type="button" className="icon-btn" aria-label={w.active ? `Jeda ${w.item}` : `Aktifkan ${w.item}`} onClick={() => jeda(w)}>{w.active ? <Pause size={18} /> : <Play size={18} />}</button>
                <button type="button" className="icon-btn" aria-label={`Hapus ${w.item}`} onClick={() => hapus(w.id)}><Trash2 size={18} /></button>
              </div>
              {w.active && (cocok[w.id]?.length > 0
                ? <div className="pantau-now"><span className="muted" style={{ fontSize: 13 }}>Yang cocok sekarang</span>
                    {cocok[w.id].map((l) => <Link key={l.id} to={`/app/sisa/${l.id}`}><span>{l.title}</span><small>{l.mode === 'Jual' ? rupiah(l.price) : l.mode} · {l.score}%</small></Link>)}</div>
                : <div className="muted" style={{ fontSize: 13 }}>Belum ada sisa yang cocok. Kamu akan dikabari saat ada.</div>)}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
