import { url, key } from './supabase'

// Penanda "sudah verifikasi manusia", berlaku selama tab ini terbuka (sama seperti sesi login).
const K = 'sj-human'
export const isHuman = () => { try { return sessionStorage.getItem(K) === '1' } catch { return false } }
export const setHuman = () => { try { sessionStorage.setItem(K, '1') } catch { /* abaikan */ } }

// Token Turnstile diperiksa di server (edge function verify-human).
export async function verifyToken(token) {
  const r = await fetch(url + '/functions/v1/verify-human', {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + key }, body: JSON.stringify({ token }),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.ok) throw new Error(d.codes?.join(', ') || d.error || 'gagal')
  return d
}
