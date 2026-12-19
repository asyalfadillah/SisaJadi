import { supabase } from './supabase'

// Kunci publik VAPID (aman dipublikasikan). Pasangan privatnya hanya ada di Supabase Vault.
const VAPID_PUBLIC = 'BMroH1FTj8xHp_oRDmYajP-OhCyE74yLBFUiMXYIGaYWeHIyPslhb1inivcplrUDC-bg0ZRIV8AYI_Lu_C6n7NY'

export const pushDidukung = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

// iPhone/iPad hanya mengizinkan push bila aplikasi sudah dipasang ke layar utama.
export const perluPasangDulu = () => {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true
  return ios && !standalone
}

const kunci = (b64) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

const reg = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('sw')), 6000))])

// 'mati' | 'aktif' | 'ditolak' | 'tidak-didukung'
export async function statusPush() {
  if (!pushDidukung()) return 'tidak-didukung'
  if (Notification.permission === 'denied') return 'ditolak'
  try {
    const sub = await (await reg()).pushManager.getSubscription()
    if (!sub || Notification.permission !== 'granted') return 'mati'
    const { data } = await supabase.rpc('sj_push_has', { p_endpoint: sub.endpoint })
    return data ? 'aktif' : 'mati'
  } catch { return 'mati' }
}

// Mengembalikan 'aktif' | 'ditolak' | 'gagal'
export async function aktifkanPush() {
  if (!pushDidukung()) return 'gagal'
  const izin = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  if (izin !== 'granted') return 'ditolak'
  try {
    const r = await reg()
    let sub = await r.pushManager.getSubscription()
    if (!sub) {
      try { sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kunci(VAPID_PUBLIC) }) }
      catch (e) {
        if (e?.name === 'InvalidStateError') { (await r.pushManager.getSubscription())?.unsubscribe(); sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kunci(VAPID_PUBLIC) }) }
        else throw e
      }
    }
    const j = sub.toJSON()
    const { error } = await supabase.rpc('sj_push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth, p_ua: navigator.userAgent.slice(0, 200) })
    if (error) throw error
    return 'aktif'
  } catch { return 'gagal' }
}

export async function matikanPush() {
  try {
    const sub = await (await reg()).pushManager.getSubscription()
    if (sub) { await supabase.rpc('sj_push_unsubscribe', { p_endpoint: sub.endpoint }); await sub.unsubscribe() }
  } catch { /* abaikan */ }
}

// Dipanggil sebelum keluar akun: perangkat ini berhenti menerima notifikasi akun tersebut.
export async function lepasPushPerangkat() {
  if (!pushDidukung()) return
  try {
    const sub = await Promise.race([navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()), new Promise((r) => setTimeout(() => r(null), 1500))])
    if (sub) await Promise.race([supabase.rpc('sj_push_unsubscribe', { p_endpoint: sub.endpoint }), new Promise((r) => setTimeout(r, 2000))])
  } catch { /* abaikan */ }
}
