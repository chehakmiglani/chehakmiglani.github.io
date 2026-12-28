// The app's own rules (guard.py, masking.py, search.py), ported from Python and checked against it.
const M64 = (1n << 64n) - 1n, IV = [0x6a09e667f3bcc908n, 0xbb67ae8584caa73bn, 0x3c6ef372fe94f82bn, 0xa54ff53a5f1d36f1n, 0x510e527fade682d1n, 0x9b05688c2b3e6c1fn, 0x1f83d9abfb41bd6bn, 0x5be0cd19137e2179n]
const SIG = ['0123456789abcdef', 'ea489fd61c02b753', 'b8c052fdae367194', '7931dcbe265a40f8', '905724afe1bc683d', '2c6a0b834d75fe19', 'c51fed4a0763928b', 'db7ec13950f4862a', '6fe9b308c2d714a5', 'a2847615fb9e3cd0', '0123456789abcdef', 'ea489fd61c02b753'].map(s => [...s].map(c => parseInt(c, 16)))
const rot = (x, n) => ((x >> n) | (x << (64n - n))) & M64
function blake8(text) { // BLAKE2b, 8-byte digest, inputs up to 128 bytes
  const bytes = new TextEncoder().encode(text), buf = new Uint8Array(128); buf.set(bytes.slice(0, 128))
  const view = new DataView(buf.buffer), m = Array.from({ length: 16 }, (_, i) => view.getBigUint64(i * 8, true))
  const h0 = IV[0] ^ 0x01010008n, v = [h0, ...IV.slice(1), ...IV]; v[12] ^= BigInt(bytes.length); v[14] ^= M64
  const g = (a, b, c, d, x, y) => { v[a] = (v[a] + v[b] + x) & M64; v[d] = rot(v[d] ^ v[a], 32n); v[c] = (v[c] + v[d]) & M64; v[b] = rot(v[b] ^ v[c], 24n); v[a] = (v[a] + v[b] + y) & M64; v[d] = rot(v[d] ^ v[a], 16n); v[c] = (v[c] + v[d]) & M64; v[b] = rot(v[b] ^ v[c], 63n) }
  for (const s of SIG) { g(0, 4, 8, 12, m[s[0]], m[s[1]]); g(1, 5, 9, 13, m[s[2]], m[s[3]]); g(2, 6, 10, 14, m[s[4]], m[s[5]]); g(3, 7, 11, 15, m[s[6]], m[s[7]]); g(0, 5, 10, 15, m[s[8]], m[s[9]]); g(1, 6, 11, 12, m[s[10]], m[s[11]]); g(2, 7, 8, 13, m[s[12]], m[s[13]]); g(3, 4, 9, 14, m[s[14]], m[s[15]]) }
  const le = h0 ^ v[0] ^ v[8]; let be = 0n; for (let i = 0n; i < 8n; i++) be = (be << 8n) | ((le >> (8n * i)) & 255n)
  return be
}
function createEngine({ rules, articles }) {
  const rx = ([p, f]) => new RegExp(p, f), MASK = rules.mask.map(([k, p, f, g]) => [k, new RegExp(p, f), g]), INJ = rules.inj.map(rx), SEV = rules.sev.map(rx), STOP = new Set(rules.stop)
  const normalise = t => t.normalize('NFKC').replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, '')
  const luhn = d => [...d].reverse().reduce((t, c, i) => { let n = +c * (i % 2 ? 2 : 1); return t + (n > 9 ? n - 9 : n) }, 0) % 10 === 0
  function mask(text) {
    text = normalise(text); const found = new Map(), counts = {}
    for (const [kind, re, groups] of MASK) text = text.replace(re, (all, g1) => {
      const value = groups ? g1 : all
      if (kind === 'CARD' && !luhn(value.replace(/\D/g, ''))) return all
      for (const [token, known] of found) if (known === value) return all.split(value).join(token)
      counts[kind] = (counts[kind] || 0) + 1; const token = `[${kind}_${counts[kind]}]`; found.set(token, value); return all.split(value).join(token)
    })
    return { text, found }
  }
  function decoded(text) {
    const out = []
    for (const [b] of text.matchAll(/[A-Za-z0-9+/]{24,}={0,2}/g)) try { const raw = b.replace(/=+$/, ''); out.push(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(raw), c => c.charCodeAt(0)))) } catch {}
    return out.join('\n')
  }
  const hits = (list, text) => list.flatMap(re => [...text.matchAll(re)].filter(m => m[0]).slice(0, 1).map(m => m[0]))
  const injection = text => { text = normalise(text); const hidden = decoded(text); return hits(INJ, text + '\n' + hidden) }
  const severe = text => hits(SEV, normalise(text))
  const isJapanese = t => /[\u3040-\u30ff\u4e00-\u9fff]/.test(t)
  function features(text) {
    text = normalise(text).toLowerCase().replace(/\[[a-z]+_\d+\]/g, ' '); const out = []
    for (const [w] of text.matchAll(/[a-z0-9]+/g)) if (!STOP.has(w) && w.length > 1) { out.push(['w:' + w, 1]); if (w.length > 4) out.push(['p:' + w.slice(0, 4), 0.6]) }
    for (const [run] of text.matchAll(/[\u30a0-\u30ff\u4e00-\u9fff々]+/g)) for (const n of [2, 3]) for (let i = 0; i + n <= run.length; i++) out.push(['j:' + run.slice(i, i + n), 1])
    return out
  }
  function embed(text) {
    const v = new Float64Array(1024)
    for (const [f, w] of features(text)) { const h = blake8(f); v[Number(h % 1024n)] += h >> 63n ? w : -w }
    for (let i = 0; i < 1024; i++) v[i] = Math.sign(v[i]) * Math.sqrt(Math.abs(v[i]))
    const n = Math.hypot(...v) || 1; return v.map(x => x / n)
  }
  let index
  function search(text, category) {
    index ||= articles.map(a => embed(a.title + ' ' + a.title + ' ' + a.body))
    const q = embed(text); if (!q.some(Boolean)) return []
    const lang = isJapanese(text) ? 'ja' : 'en'
    return articles.map((a, i) => ({ ...a, score: index[i].reduce((s, x, k) => s + x * q[k], 0) })).filter(a => a.lang === lang)
      .sort((a, b) => b.score + (b.category === category ? 0.1 : 0) - a.score - (a.category === category ? 0.1 : 0)).slice(0, 3)
  }
  return { mask, injection, severe, search, embed, features, isJapanese }
}
