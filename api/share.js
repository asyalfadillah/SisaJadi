// Pratinjau tautan (WhatsApp, Instagram, dll) untuk halaman publik /sisa/:id dan /umkm/:id.
// Mengambil index.html asli lalu mengganti judul dan meta Open Graph sesuai data. Bila ada kendala apa pun,
// halaman umum tetap dikirim, jadi situs tidak pernah rusak karena fungsi ini.
const SB = process.env.VITE_SUPABASE_URL || 'https://hwssghhtynvfhyxywwtt.supabase.co'
const KEY = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh3c3NnaGh0eW52Zmh5eHl3d3R0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3Nzk2NDUsImV4cCI6MjExMTM1NTY0NX0.ZTyCfqp2ITsr5I_m_STX1YuIfwJM50HzfqIPceuR3QY'

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const rp = (n) => 'Rp ' + Number(n).toLocaleString('id-ID')
const clip = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t }

function setMeta(html, attr, name, value) {
  const re = new RegExp('(<meta\\s+' + attr + '="' + name + '"\\s+content=")[^"]*(")', 'i')
  return re.test(html) ? html.replace(re, (_, a, b) => a + esc(value) + b) : html
}

export function bangun(html, host, t, d) {
  let title, desc, img, path
  if (t === 'sisa' && d?.listing) {
    const l = d.listing, o = d.owner
    title = `${l.title} · ${l.mode === 'Jual' ? rp(l.price) : l.mode} · SisaJadi`
    desc = clip(`${Number(l.quantity).toLocaleString('id-ID')} ${l.unit} ${l.category}${l.city ? ' di ' + l.city : ''}, oleh ${o.name}. ${l.description || 'Jual, barter, atau donasi sisa produksi UMKM di SisaJadi.'}`, 200)
    img = l.image_url; path = '/sisa/' + l.id
  } else if (t === 'umkm' && d?.owner) {
    const o = d.owner
    title = `${o.name} · Toko di SisaJadi`
    desc = clip(`${o.type ? o.type + (o.city ? ' di ' + o.city : '') + '. ' : ''}${d.listings?.length || 0} sisa produksi tersedia. ${o.desc || 'Jual, barter, atau donasi sisa produksi UMKM.'}`, 200)
    img = d.listings?.find((x) => x.image_url)?.image_url; path = '/umkm/' + o.id
  } else return html
  const url = 'https://' + host + path
  let h = html.replace(/<title>[^<]*<\/title>/i, '<title>' + esc(title) + '</title>')
  h = setMeta(h, 'name', 'description', desc)
  h = setMeta(h, 'property', 'og:title', title); h = setMeta(h, 'property', 'og:description', desc); h = setMeta(h, 'property', 'og:url', url)
  h = setMeta(h, 'name', 'twitter:title', title); h = setMeta(h, 'name', 'twitter:description', desc)
  if (img && /^https:\/\//.test(img)) { h = setMeta(h, 'property', 'og:image', img); h = setMeta(h, 'name', 'twitter:image', img); h = setMeta(h, 'property', 'og:image:alt', title) }
  h = h.replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/i, (_, a, b) => a + esc(url) + b)
  return h
}

export default async function handler(req, res) {
  const host = req.headers['x-forwarded-host'] || req.headers.host
  const t = String(req.query?.t || ''), id = String(req.query?.id || '')
  let html = ''
  try {
    const r = await fetch('https://' + host + '/index.html')
    html = await r.text()
    if (!r.ok || !html.includes('<div id="root">')) throw new Error('index')
  } catch {
    res.statusCode = 302; res.setHeader('Location', '/'); return res.end()
  }
  try {
    let d = null
    if (t === 'sisa' && /^\d{1,12}$/.test(id)) d = await rpc('sj_public_listing', { p_id: Number(id) })
    else if (t === 'umkm' && /^[0-9a-f-]{36}$/i.test(id)) d = await rpc('sj_public_store', { p_id: id })
    html = bangun(html, host, t, d)
  } catch { /* pakai halaman umum */ }
  res.statusCode = 200
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')
  res.end(html)
}

async function rpc(fn, body) {
  const c = new AbortController(); const to = setTimeout(() => c.abort(), 4000)
  try {
    const r = await fetch(SB + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: c.signal })
    return r.ok ? await r.json() : null
  } finally { clearTimeout(to) }
}
