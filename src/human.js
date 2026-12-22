import { url, key } from './supabase'

// Penanda "sudah verifikasi manusia": diingat 24 jam di perangkat ini, jadi tidak diminta di setiap kunjungan.
const K = 'sj-human'
const TTL = 24 * 3600 * 1000
// Gerbang verifikasi dimatikan secara default (butuh internet ke Cloudflare). Nyalakan lagi dengan env VITE_HUMAN_GATE=on.
const GATE_ON = import.meta.env.VITE_HUMAN_GATE === 'on'
export const isHuman = () => {
  if (!GATE_ON) return true
  try { if (sessionStorage.getItem(K) === '1') return true } catch { /* abaikan */ }
  try { const t = Number(localStorage.getItem(K)); return t > 0 && Date.now() - t < TTL } catch { return false }
}
export const setHuman = () => {
  try { sessionStorage.setItem(K, '1') } catch { /* abaikan */ }
  try { localStorage.setItem(K, String(Date.now())) } catch { /* abaikan */ }
}

// Token Turnstile atau reCAPTCHA diperiksa di server (edge function verify-human).
export async function verifyToken(token, provider = 'turnstile') {
  const r = await fetch(url + '/functions/v1/verify-human', {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + key }, body: JSON.stringify({ token, provider }),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.ok) throw new Error(d.codes?.join(', ') || d.error || 'gagal')
  return d
}
