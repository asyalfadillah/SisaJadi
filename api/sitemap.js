// Sitemap dinamis: halaman statis + semua sisa aktif (/sisa/:id) dan toko UMKM (/umkm/:id) yang bisa dibuka publik.
// Bila data gagal diambil, tetap mengirim halaman statis supaya sitemap tidak pernah kosong atau error.
const SITE = 'https://sisajadi-web.vercel.app'
const SB = process.env.VITE_SUPABASE_URL || 'https://hwssghhtynvfhyxywwtt.supabase.co'
const KEY = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh3c3NnaGh0eW52Zmh5eHl3d3R0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3Nzk2NDUsImV4cCI6MjExMTM1NTY0NX0.ZTyCfqp2ITsr5I_m_STX1YuIfwJM50HzfqIPceuR3QY'

const STATIC = [['/', 'weekly', '1.0'], ['/tentang', 'monthly', '0.7'], ['/privasi', 'yearly', '0.3']]
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const tgl = (v) => { const d = new Date(v); return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10) }
const url = (path, ch, pr, last) => `  <url><loc>${SITE}${path}</loc>${last ? `<lastmod>${last}</lastmod>` : ''}<changefreq>${ch}</changefreq><priority>${pr}</priority></url>`

export function bangunSitemap(data) {
  const out = STATIC.map(([p, c, pr]) => url(p, c, pr))
  const stores = Array.isArray(data?.stores) ? data.stores.filter((x) => typeof x === 'string' && UUID.test(x)) : []
  const listings = Array.isArray(data?.listings) ? data.listings.filter((x) => Number.isSafeInteger(Number(x?.id)) && Number(x.id) > 0) : []
  for (const id of stores) out.push(url('/umkm/' + id.toLowerCase(), 'weekly', '0.6'))
  for (const l of listings) out.push(url('/sisa/' + Number(l.id), 'daily', '0.8', tgl(l.at)))
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${out.join('\n')}\n</urlset>\n`
}

export default async function handler(req, res) {
  let data = null
  try {
    const r = await fetch(`${SB}/rest/v1/rpc/sj_public_sitemap`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(6000) })
    if (r.ok) data = await r.json()
  } catch { /* pakai halaman statis saja */ }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
  res.status(200).send(bangunSitemap(data))
}
