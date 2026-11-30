import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const SLIDES = [
  ['/slider/info-1.webp', 'Selamat datang di SisaJadi: platform circular economy untuk UMKM, dengan menu Jual, Barter, Donasi, Cari & Temukan, dan Dapatkan Inspirasi'],
  ['/slider/info-2.webp', 'Dari sisa jadi peluang: apa itu SisaJadi dan sisa apa saja yang bisa dibagikan, seperti kain, kayu, bahan alam, kemasan, dan lainnya'],
  ['/slider/info-3.webp', 'Informasi ampas kopi: manfaat utama ampas kopi sebagai kompos, pestisida organik, perawatan kulit, dan pengharum ruangan'],
]
const EVERY = 4500, RESUME = 9000

// Slider informasi di hero: jalan otomatis, bisa digeser manual (geser/swipe, panah, titik, keyboard).
export default function InfoSlider({ full = false }) {
  const track = useRef(null)
  const [i, setI] = useState(0)
  const idx = useRef(0)
  const pausedUntil = useRef(0)
  const hover = useRef(false)

  const go = useCallback((n, smooth = true) => {
    const el = track.current; if (!el) return
    const k = (n + SLIDES.length) % SLIDES.length
    el.scrollTo({ left: k * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' })
    idx.current = k; setI(k)
  }, [])
  const hold = () => { pausedUntil.current = Date.now() + RESUME }

  // sinkronkan titik saat digeser manual
  const onScroll = () => {
    const el = track.current; if (!el || !el.clientWidth) return
    const k = Math.round(el.scrollLeft / el.clientWidth)
    if (k !== idx.current) { idx.current = k; setI(k) }
  }

  // putar otomatis (berhenti saat disentuh/di-hover/tab tidak aktif, atau bila pengguna meminta mengurangi gerakan)
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) return
    const t = setInterval(() => {
      if (document.hidden || hover.current || Date.now() < pausedUntil.current) return
      go(idx.current + 1)
    }, EVERY)
    return () => clearInterval(t)
  }, [go])

  // ukuran berubah (rotasi layar): tetap pada slide aktif
  useEffect(() => {
    const on = () => go(idx.current, false)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [go])

  const key = (e) => { if (e.key === 'ArrowLeft') { hold(); go(idx.current - 1) } else if (e.key === 'ArrowRight') { hold(); go(idx.current + 1) } }

  return (
    <div className={'islider' + (full ? ' full' : '')} role="region" aria-roledescription="carousel" aria-label="Informasi SisaJadi" tabIndex={0} onKeyDown={key}
      onMouseEnter={() => { hover.current = true }} onMouseLeave={() => { hover.current = false }}
      onTouchStart={hold} onPointerDown={hold} onWheel={hold} onFocus={hold}>
      <div className="islider-track" ref={track} onScroll={onScroll} aria-live="off">
        {SLIDES.map(([src, alt], n) => (
          <div className="islider-slide" key={src} role="group" aria-roledescription="slide" aria-label={`${n + 1} dari ${SLIDES.length}`}>
            {full && <img className="bd" src={src} alt="" aria-hidden="true" loading={n === 0 ? 'eager' : 'lazy'} decoding="async" draggable="false" />}
            <img className="fg" src={src} alt={alt} loading={n === 0 ? 'eager' : 'lazy'} decoding="async" draggable="false" />
          </div>))}
      </div>
      <button type="button" className="islider-arrow l" aria-label="Sebelumnya" onClick={() => { hold(); go(i - 1) }}><ChevronLeft size={22} /></button>
      <button type="button" className="islider-arrow r" aria-label="Berikutnya" onClick={() => { hold(); go(i + 1) }}><ChevronRight size={22} /></button>
      <div className="islider-dots">
        {SLIDES.map((_, n) => <button key={n} type="button" className={n === i ? 'on' : ''} aria-label={`Slide ${n + 1}`} aria-current={n === i} onClick={() => { hold(); go(n) }} />)}
      </div>
    </div>
  )
}
