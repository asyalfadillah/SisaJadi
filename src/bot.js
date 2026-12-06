// Asisten bantuan: mencocokkan pertanyaan dengan artikel Pusat Bantuan (tabel sj_help). Tanpa LLM.
const STOP = new Set('yang dan atau di ke dari untuk dengan pada ini itu ada apa apakah bagaimana gimana cara bisa dong ya kok sih saya aku kamu kita mau ingin tolong mohon minta bantu bantuan tidak nggak gak belum sudah udah kalau jika kenapa mengapa kapan dimana mana bagaimanakah apakah adalah akan sedang lagi juga agar supaya biar lah nya kah pun'.split(' '))

// Topik yang menyangkut uang/sengketa/keamanan: tidak dijawab otomatis, langsung ke admin.
const SENSITIF = /refund|uang kembali|dikembalikan|sengketa|penipu|penipuan|tertipu|ditipu|komplain|complain|lapor|diblokir|dibekukan|banned|(uang|saldo|dana|pembayaran|bayaran) (belum|tidak) masuk|hilang|rusak|tidak sesuai|salah kirim|retur|dibobol|diretas|hack/i

// Pengecekan data milik pengguna sendiri (hanya baca). Pertanyaan "cara ..." tetap dijawab artikel.
const DATA = [
  ['pembeli_cocok', /pembeli\s*(yang\s*)?cocok|ada pembeli|calon pembeli/i],
  ['request_masuk', /(request|permintaan)\s*(yang\s*)?(masuk|baru|menunggu)|pesanan\s*(masuk|baru)|ada (yang )?(request|minta)/i],
  ['request_saya', /(request|pesanan|permintaan)\s*(saya|ku)|status\s*(request|pesanan|permintaan)/i],
  ['saldo', /(cek|lihat|berapa|sisa)\s*(saldo|pendapatan|dompet)|saldo\s*(saya|ku|dompet)|pendapatan\s*(saya|ku)/i],
  ['poin', /(eco\s*point|poin)\s*(saya|ku)|berapa\s*(eco\s*)?poin/i],
  ['sisa_saya', /(sisa|listing|produk|barang|jualan|dagangan)\s*(saya|ku|aktif)|apa saja (sisa|yang (saya )?(jual|unggah))|berapa (sisa|listing)|data penyedia(an)?|ringkasan penyedia/i],
]
const CARA = /\b(cara|bagaimana|gimana|kenapa|mengapa)\b/i

const strip = (w) => w.replace(/(kan|lah|kah|nya|an|i)$/, '')
export const tokens = (s) => [...new Set(String(s || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/[\s-]+/).filter((w) => w.length >= 3 && !STOP.has(w)).map(strip).filter((w) => w.length >= 3))]
const has = (set, t) => set.has(t) || [...set].some((x) => x.length >= 4 && t.length >= 4 && Math.abs(x.length - t.length) <= 1 && (x.startsWith(t) || t.startsWith(x)))

const OBROLAN = [
  ['terima_kasih', /terima ?kasih|makasih|thanks|thank you|thx|trims/i],
  ['sampai_jumpa', /sampai jumpa|dadah|\bbye\b/i],
  ['siapa', /siapa (kamu|anda)|kamu (siapa|bot|robot|ai)\b|ini (bot|robot)/i],
  ['halo', /^\s*(halo|hallo|hai|hi|hei|hello|p|permisi|selamat (pagi|siang|sore|malam)|assalamu'?alaikum|met (pagi|siang|sore|malam))\b/i],
]

// Mengembalikan { kind: 'jawab' | 'mungkin' | 'obrolan' | 'tidak_tahu' | 'teruskan' | null, article, key, score }
// 'teruskan' = topik sensitif (langsung ke admin). 'tidak_tahu' = tidak ada artikel yang cocok (tawarkan topik atau admin).
export function tanya(q, artikel) {
  if (SENSITIF.test(q)) return { kind: 'teruskan', article: null, score: 0 }
  const d = !CARA.test(q) && DATA.find(([, re]) => re.test(q))
  if (d) return { kind: 'data', article: null, key: d[0], score: 1 }
  // Ucapan pendek (terima kasih, perpisahan, "kamu siapa") dijawab dulu agar tidak salah cocok ke artikel.
  const pendek = q.length <= 40 && OBROLAN.find(([k, re]) => k !== 'halo' && re.test(q))
  if (pendek) return { kind: 'obrolan', article: null, key: pendek[0], score: 0 }
  const Q = tokens(q)
  const o0 = OBROLAN.find(([, re]) => re.test(q))
  if (!Q.length) return o0 ? { kind: 'obrolan', article: null, key: o0[0], score: 0 } : { kind: null, article: null, score: 0 }
  if (!artikel?.length) return { kind: 'tidak_tahu', article: null, score: 0 }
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
  const o = OBROLAN.find(([, re]) => re.test(q))
  if (o) return { kind: 'obrolan', article: null, key: o[0], score: bestScore }
  return { kind: 'tidak_tahu', article: null, score: bestScore }
}
