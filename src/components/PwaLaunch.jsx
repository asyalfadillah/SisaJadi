import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'

// Hanya untuk aplikasi yang dipasang (PWA) di HP: animasi logo saat dibuka, lalu langsung ke halaman masuk.
const isPwaPhone = () => {
  try {
    const pwa = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
    return pwa && window.matchMedia('(max-width: 700px)').matches
  } catch { return false }
}
const KEY = 'sj-launch'

export default function PwaLaunch() {
  const [show, setShow] = useState(() => { try { return isPwaPhone() && !sessionStorage.getItem(KEY) } catch { return false } })
  const [waktu, setWaktu] = useState(false)
  const { user, loading } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const diam = useReducedMotion()

  useEffect(() => {
    if (!show) return
    try { sessionStorage.setItem(KEY, '1'); sessionStorage.setItem('sj-splash', '1') } catch { /* abaikan */ }
    const t = setTimeout(() => setWaktu(true), diam ? 700 : 2300)
    return () => clearTimeout(t)
  }, [show, diam])

  // Batas akhir: jaringan lambat/putus tidak boleh membuat animasi menggantung.
  useEffect(() => {
    if (!show) return
    const t = setTimeout(() => setShow(false), 6000)
    return () => clearTimeout(t)
  }, [show])

  // Selesai bila animasi sudah cukup lama dan status login sudah diketahui.
  useEffect(() => {
    if (!show || !waktu || loading) return
    if (!user) nav('/masuk', { replace: true })
    else if (loc.pathname === '/') nav('/app', { replace: true })
    setShow(false)
  }, [show, waktu, loading, user, nav, loc.pathname])

  if (!show) return null
  return (
    <div className="pwa-launch" role="status" aria-label="Memuat SisaJadi">
      <div className="pwa-stage">
        {!diam && [0, 1].map((i) => (
          <motion.span key={i} className="pwa-ring" initial={{ scale: .5, opacity: .55 }} animate={{ scale: 2.4, opacity: 0 }} transition={{ duration: 1.8, delay: .5 + i * .6, ease: 'easeOut', repeat: 0 }} />
        ))}
        <motion.img src="/logo.png" alt="" width="132" height="132" className="pwa-logo"
          initial={diam ? false : { scale: .3, rotate: -14, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 160, damping: 13, mass: .9 }} />
      </div>
      <motion.div className="pwa-name" initial={diam ? false : { y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: .7, duration: .6, ease: [.22, 1, .36, 1] }}>
        Sisa<span>Jadi</span>
      </motion.div>
      <motion.div className="pwa-tag" initial={diam ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1, duration: .6 }}>Sisa produksi jadi bernilai lagi</motion.div>
    </div>
  )
}
