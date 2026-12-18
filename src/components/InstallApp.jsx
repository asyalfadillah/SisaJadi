import { useEffect, useState } from 'react'
import { Download, X, Share } from 'lucide-react'

const K = 'sj-install-dismiss'
const get = () => { try { return localStorage.getItem(K) === '1' } catch { return false } }
const set = () => { try { localStorage.setItem(K, '1') } catch { /* abaikan */ } }
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream

// Ajakan memasang SisaJadi ke layar utama. Android/Chrome: tombol pasang; iPhone: petunjuk manual.
export default function InstallApp() {
  const [ev, setEv] = useState(null)
  const [hide, setHide] = useState(() => get() || standalone())
  const [ios] = useState(() => isIOS())
  useEffect(() => {
    const on = (e) => { e.preventDefault(); setEv(e) }
    const done = () => { setEv(null); setHide(true) }
    window.addEventListener('beforeinstallprompt', on); window.addEventListener('appinstalled', done)
    return () => { window.removeEventListener('beforeinstallprompt', on); window.removeEventListener('appinstalled', done) }
  }, [])
  if (hide || (!ev && !ios)) return null
  const pasang = async () => { try { await ev.prompt(); await ev.userChoice } catch { /* dibatalkan */ } setEv(null); setHide(true) }
  const tutup = () => { set(); setHide(true) }
  return (
    <div className="install card" role="region" aria-label="Pasang aplikasi">
      <div className="install-ico"><Download size={20} /></div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <b>Pasang SisaJadi di HP-mu</b>
        <div className="muted" style={{ fontSize: 13.5 }}>{ev ? 'Buka lebih cepat dari layar utama, tampil layar penuh.' : <>Ketuk <Share size={13} style={{ verticalAlign: '-2px' }} /> Bagikan, lalu “Tambahkan ke Layar Utama”.</>}</div>
      </div>
      {ev && <button type="button" className="btn sm" onClick={pasang}>Pasang</button>}
      <button type="button" className="install-x" aria-label="Tutup" onClick={tutup}><X size={18} /></button>
    </div>
  )
}
