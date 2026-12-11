import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Mic, X, ArrowUpRight, Clock } from 'lucide-react'
import { supabase, rupiah } from '../supabase'
import { CatIcon } from './ui'

const POPULER = ['Ampas kopi', 'Kain perca', 'Kardus', 'Botol kaca', 'Kayu', 'Plastik']

// Kolom pencarian dengan popup hasil langsung: sisa yang cocok + menu/fitur yang cocok.
// fitur: [Ikon, bg, fg, judul, tujuan]
export default function CariCepat({ fitur = [] }) {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [buka, setBuka] = useState(false)
  const [hasil, setHasil] = useState(null)
  const [pos, setPos] = useState(-1)
  const box = useRef(null)
  const seq = useRef(0)
  const term = q.trim()

  // ambil sisa yang cocok (ditunda 250 ms; hasil lama diabaikan)
  useEffect(() => {
    if (term.length < 2) { setHasil(null); return }
    const id = ++seq.current
    const t = setTimeout(async () => {
      const x = term.replace(/[%,()_\\]/g, ' ')
      const { data } = await supabase.from('sj_listings')
        .select('id,title,category,mode,price,city')
        .eq('status', 'aktif')
        .or(`title.ilike.%${x}%,city.ilike.%${x}%,owner_name.ilike.%${x}%,category.ilike.%${x}%`)
        .order('created_at', { ascending: false }).limit(5)
      if (id === seq.current) setHasil(data || [])
    }, 250)
    return () => clearTimeout(t)
  }, [term])

  // tutup saat klik di luar
  useEffect(() => {
    const f = (e) => { if (box.current && !box.current.contains(e.target)) setBuka(false) }
    document.addEventListener('pointerdown', f)
    return () => document.removeEventListener('pointerdown', f)
  }, [])

  const menu = term.length >= 1 ? fitur.filter((f) => f[3].toLowerCase().includes(term.toLowerCase())).slice(0, 3) : []
  const baris = term.length < 2
    ? POPULER.map((k) => ({ k: 'pop', t: k, go: () => cari(k) }))
    : [
      ...menu.map((m) => ({ k: 'menu', m, go: () => ke(m[4]) })),
      ...(hasil || []).map((l) => ({ k: 'sisa', l, go: () => ke('/app/sisa/' + l.id) })),
    ]
  function ke(to) { setBuka(false); nav(to) }
  function cari(k) { setQ(k); setBuka(false); nav('/app/jelajahi?q=' + encodeURIComponent(k)) }
  const submit = (e) => {
    e.preventDefault()
    if (pos >= 0 && baris[pos]) baris[pos].go()
    else if (term) cari(term)
  }
  const tombol = (e) => {
    if (e.key === 'Escape') setBuka(false)
    else if (e.key === 'ArrowDown') { e.preventDefault(); setBuka(true); setPos((p) => Math.min(p + 1, baris.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setPos((p) => Math.max(p - 1, -1)) }
  }
  const ubah = (v) => { setQ(v); setBuka(true); setPos(-1) }
  const kosong = term.length >= 2 && hasil && hasil.length === 0 && menu.length === 0

  return (
    <div className="cari" ref={box}>
      <form className="search" role="search" onSubmit={submit}>
        <Search size={20} color="#2E7D4F" />
        <input placeholder="Cari ampas kopi, kain perca…" value={q} onChange={(e) => ubah(e.target.value)} onFocus={() => setBuka(true)} onKeyDown={tombol}
          aria-label="Cari sisa produksi" aria-expanded={buka} aria-autocomplete="list" autoComplete="off" enterKeyHint="search" />
        {q ? <button type="button" className="cari-x" aria-label="Hapus pencarian" onClick={() => { setQ(''); setHasil(null); setBuka(true) }}><X size={18} /></button> : <Mic size={18} color="#2E7D4F" />}
      </form>
      {buka && (
        <div className="cari-pop" role="listbox">
          {term.length < 2 ? (
            <>
              <div className="cari-h">Pencarian populer</div>
              {baris.map((b, i) => (
                <button key={b.t} type="button" role="option" aria-selected={pos === i} className={'cari-row' + (pos === i ? ' on' : '')} onClick={b.go}>
                  <span className="cari-ic"><Clock size={16} /></span><span className="cari-t">{b.t}</span><ArrowUpRight size={16} className="cari-go" />
                </button>
              ))}
            </>
          ) : (
            <>
              {menu.length > 0 && <div className="cari-h">Menu</div>}
              {baris.filter((b) => b.k === 'menu').map((b) => {
                const i = baris.indexOf(b); const [I, bg, fg, t] = b.m
                return (
                  <button key={t} type="button" role="option" aria-selected={pos === i} className={'cari-row' + (pos === i ? ' on' : '')} onClick={b.go}>
                    <span className="cari-ic" style={{ background: bg }}><I size={16} color={fg} /></span><span className="cari-t">{t}</span><ArrowUpRight size={16} className="cari-go" />
                  </button>
                )
              })}
              {(hasil === null || hasil.length > 0) && <div className="cari-h">Sisa produksi</div>}
              {hasil === null && <div className="cari-info">Mencari…</div>}
              {baris.filter((b) => b.k === 'sisa').map((b) => {
                const i = baris.indexOf(b); const l = b.l
                return (
                  <button key={l.id} type="button" role="option" aria-selected={pos === i} className={'cari-row' + (pos === i ? ' on' : '')} onClick={b.go}>
                    <span className="cari-ic"><CatIcon cat={l.category} size={18} /></span>
                    <span className="cari-t"><b>{l.title}</b><small>{l.category} · {l.city}</small></span>
                    <span className="cari-p">{l.mode === 'Jual' ? rupiah(l.price) : l.mode}</span>
                  </button>
                )
              })}
              {kosong && <div className="cari-info">Tidak ada sisa yang cocok dengan “{term}”.</div>}
              <button type="button" className="cari-all" onClick={() => cari(term)}><Search size={15} />Lihat semua hasil “{term}”</button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
