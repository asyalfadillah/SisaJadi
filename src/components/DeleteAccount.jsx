import { useState } from 'react'
import { Trash2, AlertTriangle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { rpc, toast } from '../supabase'
import { useAuth } from '../auth'

// Tombol + dialog konfirmasi hapus akun permanen.
export default function DeleteAccount({ max }) {
  const { signOut } = useAuth()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [txt, setTxt] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const go = async (e) => {
    e.preventDefault(); if (busy || txt.trim().toUpperCase() !== 'HAPUS') return
    setBusy(true); setErr('')
    try {
      await rpc('sj_delete_account', { p_confirm: txt })
      try { await signOut() } catch { /* sesi sudah tidak berlaku */ }
      toast('Akunmu sudah dihapus'); nav('/', { replace: true })
    } catch (er) { setErr(er.message || 'Gagal menghapus akun'); setBusy(false) }
  }
  return (
    <>
      <button className="btn block" style={{ marginTop: 10, maxWidth: max, background: "#C0392B", boxShadow: "none" }} onClick={() => { setOpen(true); setTxt(''); setErr('') }}><Trash2 size={18} />Hapus Akun</button>
      {open && (
        <div className="modal-back" onClick={() => !busy && setOpen(false)}>
          <form className="card modal-box" style={{ maxWidth: 420, textAlign: 'left' }} role="alertdialog" aria-modal="true" aria-label="Hapus akun" onClick={(e) => e.stopPropagation()} onSubmit={go}>
            <div className="modal-ico" style={{ background: '#FCE4E4', color: '#C0392B' }}><AlertTriangle size={30} /></div>
            <h3 style={{ textAlign: 'center' }}>Hapus akun permanen?</h3>
            <p style={{ fontSize: 15, margin: '0 0 8px' }}>Semua datamu akan dihapus dan <b>tidak bisa dikembalikan</b>: profil, sisa yang diunggah, request, chat, favorit, Eco Point, dan riwayat pembayaran.</p>
            <p className="muted" style={{ fontSize: 14, margin: '0 0 12px' }}>Akun dengan saldo dompet atau dana yang masih ditahan tidak bisa dihapus sebelum diselesaikan.</p>
            <div className="field"><label>Ketik <b>HAPUS</b> untuk konfirmasi</label><input className="input" autoFocus autoComplete="off" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="HAPUS" /></div>
            {err && <div className="err" role="alert">{err}</div>}
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn sec" style={{ flex: 1 }} onClick={() => setOpen(false)} disabled={busy}>Batal</button>
              <button className="btn danger" style={{ flex: 1 }} disabled={busy || txt.trim().toUpperCase() !== 'HAPUS'}>{busy ? 'Menghapus…' : 'Hapus Akun'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
