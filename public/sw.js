// Service worker SisaJadi: hanya menyimpan kerangka halaman dan berkas statis.
// Data (Supabase), login, dan permintaan lintas situs TIDAK pernah disimpan.
const VER = 'sj-v1'
const SHELL = ['/', '/logo.png', '/icon-192.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VER).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const r = e.request
  if (r.method !== 'GET') return
  const u = new URL(r.url)
  if (u.origin !== self.location.origin) return // Supabase, font, Cloudflare: biarkan langsung ke jaringan
  if (r.mode === 'navigate') {
    // Halaman: selalu coba jaringan dulu supaya tidak memuat versi lama; cadangan dari cache saat offline.
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(VER).then((c) => c.put('/', cp)) } return res }).catch(() => caches.match('/')))
    return
  }
  if (u.pathname.startsWith('/assets/')) {
    // Berkas ber-hash tidak pernah berubah isinya: cache dulu.
    e.respondWith(caches.match(r).then((hit) => hit || fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(VER).then((c) => c.put(r, cp)) } return res })))
  }
})
