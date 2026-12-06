// Asisten bantuan: mencocokkan pertanyaan dengan artikel Pusat Bantuan (tabel sj_help). Tanpa LLM.
const STOP = new Set('yang dan atau di ke dari untuk dengan pada ini itu ada apa apakah bagaimana gimana cara bisa dong ya kok sih saya aku kamu kita mau ingin tolong mohon minta bantu bantuan tidak nggak gak belum sudah udah kalau jika kenapa mengapa kapan dimana mana bagaimanakah apakah adalah akan sedang lagi juga agar supaya biar lah nya kah pun'.split(' '))

// Topik yang menyangkut uang/sengketa/keamanan: tidak dijawab otomatis, langsung ke admin.
const SENSITIF = /refund|uang kembali|dikembalikan|sengketa|penipu|penipuan|tertipu|ditipu|komplain|complain|lapor|diblokir|dibekukan|banned|(uang|saldo|dana|pembayaran|bayaran) (belum|tidak) masuk|hilang|rusak|tidak sesuai|salah kirim|retur|dibobol|diretas|hack/i

const strip = (w) => w.replace(/(kan|lah|kah|nya|an|i)$/, '')
export const tokens = (s) => [...new Set(String(s || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/[\s-]+/).filter((w) => w.length >= 3 && !STOP.has(w)).map(strip).filter((w) => w.length >= 3))]
const has = (set, t) => set.has(t) || [...set].some((x) => x.length >= 4 && t.length >= 4 && Math.abs(x.length - t.length) <= 1 && (x.startsWith(t) || t.startsWith(x)))

// Mengembalikan { kind: 'jawab' | 'mungkin' | 'teruskan' | null, article, score }
export function tanya(q, artikel) {
  if (SENSITIF.test(q)) return { kind: 'teruskan', article: null, score: 0 }
  const Q = tokens(q)
  if (!Q.length || !artikel?.length) return { kind: null, article: null, score: 0 }
  let best = null, bestScore = 0
  for (const a of artikel) {
    const kuat = new Set([...tokens(a.title), ...tokens(a.keywords)])
    const lemah = new Set([...tokens(a.category), ...tokens(Array.isArray(a.steps) ? a.steps.join(' ') : a.steps)])
    let s = 0, k = 0
    for (const t of Q) { if (has(kuat, t)) { s += 3; k++ } else if (has(lemah, t)) s += 1 }
    s /= 3 * Q.length
    if (k > 0 && s > bestScore) { bestScore = s; best = a }
  }
  if (best && bestScore >= 0.6) return { kind: 'jawab', article: best, score: bestScore }
  if (best && bestScore >= 0.3) return { kind: 'mungkin', article: best, score: bestScore }
  return { kind: 'teruskan', article: null, score: bestScore }
}
