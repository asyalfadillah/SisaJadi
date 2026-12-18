import { useEffect, useState } from 'react'
import { BadgeCheck, Flag } from 'lucide-react'
import { supabase, toast } from '../supabase'

// Lencana "UMKM terverifikasi" (diberikan admin).
export const VerifiedBadge = ({ size = 15, label = false }) => (
  <span className="vbadge" title="UMKM terverifikasi oleh tim SisaJadi"><BadgeCheck size={size} aria-hidden="true" />{label ? ' Terverifikasi' : <span className="sr">UMKM terverifikasi</span>}</span>
)

// Daftar penjual terverifikasi dimuat sekali untuk semua kartu (cache 60 detik).
let cache = null, at = 0, pending = null
const load = () => {
  if (cache && Date.now() - at < 60000) return Promise.resolve(cache)
  if (!pending) pending = supabase.rpc('sj_verified_ids').then(({ data }) => { cache = new Set(Array.isArray(data) ? data : []); at = Date.now(); pending = null; return cache }, () => { pending = null; return new Set() })
  return pending
}
export function VerifiedMark({ ownerId }) {
  const [ok, setOk] = useState(() => !!(ownerId && cache?.has(ownerId)))
  useEffect(() => { if (!ownerId) return; let on = true; load().then((s) => on && setOk(s.has(ownerId))); return () => { on = false } }, [ownerId])
  return ok ? <VerifiedBadge /> : null
}

const ALASAN = [['spam', 'Spam atau iklan tidak relevan'], ['menipu', 'Dugaan penipuan'], ['tidak_sesuai', 'Barang tidak sesuai deskripsi atau foto'], ['terlarang', 'Barang terlarang atau berbahaya'], ['lainnya', 'Lainnya']]

// Tombol + dialog laporan untuk sisa atau pengguna.
export function ReportButton({ listingId = null, userId = null, label = 'Laporkan' }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('spam')
  const [detail, setDetail] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const kirim = async (e) => {
    e.preventDefault(); if (busy) return
    setBusy(true); setErr('')
    const { error } = await supabase.rpc('sj_report', { p_listing: listingId, p_user: userId, p_reason: reason, p_detail: detail.trim() || null })
    setBusy(false)
    if (error) return setErr(error.message)
    setOpen(false); setDetail(''); setReason('spam'); toast('Laporan terkirim. Terima kasih, tim kami akan memeriksanya.')
  }
  return (
    <>
      <button type="button" className="report-btn" onClick={() => { setOpen(true); setErr('') }}><Flag size={15} />{label}</button>
      {open && (
        <div className="modal-back" onClick={() => !busy && setOpen(false)}>
          <form className="card modal-box" style={{ maxWidth: 420, textAlign: 'left' }} role="dialog" aria-modal="true" aria-label="Laporkan" onClick={(e) => e.stopPropagation()} onSubmit={kirim}>
            <h3 style={{ margin: '0 0 6px' }}>Laporkan {listingId ? 'sisa ini' : 'pengguna ini'}</h3>
            <p className="muted" style={{ fontSize: 14, margin: '0 0 14px' }}>Laporanmu hanya dilihat tim SisaJadi dan tidak diberitahukan ke yang dilaporkan.</p>
            <div className="field"><label>Alasan</label><select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>{ALASAN.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
            <div className="field"><label>Keterangan (opsional)</label><textarea className="input" maxLength={500} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Ceritakan singkat apa yang terjadi" /></div>
            {err && <div className="err" role="alert">{err}</div>}
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn sec" style={{ flex: 1 }} onClick={() => setOpen(false)} disabled={busy}>Batal</button>
              <button className="btn" style={{ flex: 1 }} disabled={busy}>{busy ? 'Mengirim…' : 'Kirim laporan'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
