import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CheckCircle2, AlertTriangle } from 'lucide-react'
import { Bg, Logo } from '../components/ui'

// Tujuan tautan konfirmasi email. Supabase menaruh hasilnya di hash/query URL:
// sukses -> sesi atau kode; gagal -> error=access_denied&error_code=otp_expired.
const gagal = () => {
  const q = (window.location.hash || '') + '&' + (window.location.search || '')
  return /error(_code|_description)?=/.test(q)
}

export default function AkunTerverifikasi() {
  const err = gagal()
  useEffect(() => { document.title = (err ? 'Tautan tidak berlaku' : 'Akun terdaftar') + ' · Sisa Jadi' }, [err])
  return (
    <>
      <Bg />
      <div className="auth">
        <motion.div className="card auth-box" style={{ textAlign: 'center' }} initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.45 }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}><Logo size={22} /></div>
          <div className="modal-ico" style={{ margin: '22px auto 14px', background: err ? '#FBE3D6' : '#E3F1E6', color: err ? '#B5532A' : '#2E7D4F' }}>
            {err ? <AlertTriangle size={34} /> : <CheckCircle2 size={34} />}
          </div>
          {err ? (<>
            <h2 style={{ margin: '0 0 8px' }}>Tautan tidak berlaku</h2>
            <p className="muted" style={{ margin: '0 0 22px', lineHeight: 1.7 }}>Tautan konfirmasi sudah kedaluwarsa atau pernah dipakai. Kalau akunmu sudah aktif, langsung masuk saja. Kalau belum, daftar lagi dengan email yang sama dan kami kirim email konfirmasi baru.</p>
            <Link to="/masuk" className="btn block">Ke Halaman Masuk</Link>
          </>) : (<>
            <h2 style={{ margin: '0 0 8px' }}>Akunmu sudah terdaftar</h2>
            <p className="muted" style={{ margin: '0 0 22px', lineHeight: 1.7 }}>Email berhasil dikonfirmasi. Sekarang kamu bisa masuk dan mulai memakai SisaJadi.</p>
            <Link to="/masuk" className="btn block">Masuk</Link>
          </>)}
        </motion.div>
      </div>
    </>
  )
}
