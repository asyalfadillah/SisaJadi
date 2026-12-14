export const IG_URL = 'https://www.instagram.com/sisajadi_/'

const Ikon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
  </svg>
)

// Tautan ke Instagram SisaJadi. variant "pill" = tombol bulat, "teks" = tautan biasa.
export default function InstagramLink({ variant = 'pill', label = '@sisajadi_' }) {
  return (
    <a className={variant === 'pill' ? 'ig-pill' : 'ig-teks'} href={IG_URL} target="_blank" rel="noopener noreferrer" aria-label="Instagram SisaJadi (buka di tab baru)">
      <Ikon size={variant === 'pill' ? 18 : 15} />{label}
    </a>
  )
}
