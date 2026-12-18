import { useEffect, useRef, useState } from 'react'
import { Share2, Link2, MessageCircle } from 'lucide-react'
import { toast } from '../supabase'

// Tombol bagikan: WhatsApp, salin tautan, dan menu bagikan bawaan HP (Instagram dll) bila tersedia.
export default function ShareButton({ url, title, text, inline = false, label = 'Bagikan' }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    if (!open) return
    const off = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc) }
  }, [open])
  const pesan = (text || title) + '\n' + url
  const salin = async () => {
    try { await navigator.clipboard.writeText(url); toast('Tautan disalin') }
    catch { window.prompt('Salin tautan ini:', url) }
    setOpen(false)
  }
  const native = async () => { try { await navigator.share({ title, text, url }) } catch { /* dibatalkan */ } setOpen(false) }
  return (
    <div className={'share' + (inline ? ' inline' : '')} ref={box}>
      {inline
        ? <button type="button" className="btn sm sec" aria-expanded={open} onClick={() => setOpen(!open)}><Share2 size={16} />{label}</button>
        : <button type="button" className="back" aria-label="Bagikan" aria-expanded={open} onClick={() => setOpen(!open)}><Share2 size={19} color="#2E7D4F" /></button>}
      {open && (
        <div className="share-pop" role="menu">
          <a role="menuitem" href={'https://wa.me/?text=' + encodeURIComponent(pesan)} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}><MessageCircle size={17} /> WhatsApp</a>
          <button role="menuitem" type="button" onClick={salin}><Link2 size={17} /> Salin tautan</button>
          {typeof navigator !== 'undefined' && navigator.share && <button role="menuitem" type="button" onClick={native}><Share2 size={17} /> Lainnya…</button>}
        </div>
      )}
    </div>
  )
}
