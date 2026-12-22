// Memeriksa token verifikasi manusia di server. Secret key hanya ada di server.
//  - provider "turnstile" (bawaan): Cloudflare Turnstile, secret TURNSTILE_SECRET_KEY
//  - provider "recaptcha": Google reCAPTCHA v2, secret RECAPTCHA_SECRET_KEY
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405)
  let token = ''
  let provider = 'turnstile'
  try { const b = await req.json(); token = String(b?.token || ''); if (b?.provider === 'recaptcha') provider = 'recaptcha' } catch { /* kosong */ }
  if (!token || token.length > 4096) return json({ ok: false, error: 'no_token' }, 400)

  const secret = Deno.env.get(provider === 'recaptcha' ? 'RECAPTCHA_SECRET_KEY' : 'TURNSTILE_SECRET_KEY')
  // Secret belum dipasang: jangan mengunci situs, tapi tandai belum diverifikasi server.
  if (!secret) return json({ ok: true, configured: false })

  const form = new URLSearchParams({ secret, response: token })
  const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (ip) form.set('remoteip', ip)
  const url = provider === 'recaptcha'
    ? 'https://www.google.com/recaptcha/api/siteverify'
    : 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
  try {
    const r = await fetch(url, { method: 'POST', body: form })
    const d = await r.json()
    return json({ ok: !!d.success, configured: true, codes: d['error-codes'] || [] })
  } catch {
    return json({ ok: false, error: 'upstream' }, 502)
  }
})
