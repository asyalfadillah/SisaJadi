import { url, key } from './supabase'

// Penanda "sudah verifikasi manusia": diingat 24 jam di perangkat ini, jadi tidak diminta di setiap kunjungan.
const K = 'sj-human'
const TTL = 24 * 3600 * 1000
export const isHuman = () => {
  try { if (sessionStorage.getItem(K) === '1') return true } catch { /* abaikan */ }
  try { const t = Number(localStorage.getItem(K)); return t > 0 && Date.now() - t < TTL } catch { return false }
}
export const setHuman = () => {
  try { sessionStorage.setItem(K, '1') } catch { /* abaikan */ }
  try { localStorage.setItem(K, String(Date.now())) } catch { /* abaikan */ }
}

// Token Turnstile diperiksa di server (edge function verify-human).
export async function verifyToken(token) {
  const r = await fetch(url + '/functions/v1/verify-human', {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + key }, body: JSON.stringify({ token }),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.ok) throw new Error(d.codes?.join(', ') || d.error || 'gagal')
  return d
}
