import { useState } from 'react'
import { Eye, EyeOff, Check, Circle } from 'lucide-react'

// Aturan kata sandi baru: minimal 8 karakter, diawali huruf besar, memuat angka.
export const passRules = (p = '') => [
  ['Minimal 8 karakter', p.length >= 8],
  ['Diawali huruf besar (A–Z)', /^[A-Z]/.test(p)],
  ['Mengandung angka (0–9)', /\d/.test(p)],
]
export const passValid = (p) => passRules(p).every(([, ok]) => ok)

export default function PasswordInput({ value, onChange, autoComplete, required = true, rules = false, placeholder, ...rest }) {
  const [show, setShow] = useState(false)
  return (
    <>
      <div style={{ position: 'relative' }}>
        <input {...rest} className="input" style={{ paddingRight: 48 }} type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} required={required} placeholder={placeholder} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'} aria-pressed={show} title={show ? 'Sembunyikan' : 'Lihat'}
          style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', width: 38, height: 38, border: 0, background: 'none', cursor: 'pointer', color: 'var(--muted)', display: 'grid', placeItems: 'center', borderRadius: 12 }}>
          {show ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
      {rules && (
        <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'grid', gap: 4, fontSize: 13.5 }}>
          {passRules(value).map(([t, ok]) => <li key={t} style={{ display: 'flex', gap: 6, alignItems: 'center', color: ok ? 'var(--green)' : 'var(--muted)' }}>{ok ? <Check size={15} /> : <Circle size={13} />}{t}</li>)}
        </ul>
      )}
    </>
  )
}
