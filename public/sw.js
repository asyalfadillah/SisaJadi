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

// ---- Notifikasi push ----
const dalam = (u) => { try { const x = new URL(u, self.location.origin); return x.origin === self.location.origin ? x.pathname + x.search : '/app/notifikasi' } catch { return '/app/notifikasi' } }
self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = {} }
  const title = String(d.t || 'SisaJadi').slice(0, 100)
  const opsi = { body: String(d.b || '').slice(0, 180), icon: '/icon-192.png', badge: '/favicon-64.png', tag: String(d.g || 'sj-n-' + (d.id || 'x')).slice(0, 60), renotify: !!d.g, data: { u: dalam(d.u) } }
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
      // Aplikasi sedang terbuka di depan: cukup toast di dalam aplikasi, jangan ganggu dengan notifikasi sistem.
      if (cs.some((c) => c.visibilityState === 'visible' && c.focused)) return
      return self.registration.showNotification(title, opsi)
    })
  )
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const u = dalam(e.notification.data && e.notification.data.u)
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
      const c = cs[0]
      if (c) return c.focus().then(() => ('navigate' in c ? c.navigate(u).catch(() => self.clients.openWindow(u)) : self.clients.openWindow(u)))
      return self.clients.openWindow(u)
    })
  )
})
