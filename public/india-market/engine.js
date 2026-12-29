// Browser version of the project's calculations. No page code here, so tests can run it in Node.
//   evaluate()        pipeline/imp/surveillance/rules.py
//   fundStats()       dbt/models/marts/mart_fund_performance.sql
//   holdings(), xirr  dbt/models/marts/mart_portfolio_holdings.sql, pipeline/imp/portfolio/xirr.py
// tests/test_webdemo.py checks that the rules, XIRR and fund figures agree with Python.

const DAY = 864e5
const ms = d => Date.parse(d + 'T00:00:00Z')
const nan = NaN
const mean = a => a.reduce((s, x) => s + x, 0) / a.length
const std = a => { if (a.length < 2) return nan; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)) }

// Python rounds exact halves to the even digit; JavaScript doesn't
function fix(x, n = 0) {
  if (!Number.isFinite(x)) return Number.isNaN(x) ? 'nan' : x > 0 ? 'inf' : '-inf'
  const p = Math.abs(x) * 10 ** n, f = Math.floor(p)
  if (n === 0 && p - f === 0.5) return (x < 0 ? '-' : '') + (f % 2 ? f + 1 : f)
  return x.toFixed(n)
}
const plus = (x, n) => (x >= 0 ? '+' : '') + fix(x, n)
const pct = (x, n = 1) => fix(x * 100, n) + '%'
const pctPlus = (x, n = 1) => plus(x * 100, n) + '%'

// ---------- surveillance rules ----------
const WINDOW = 20, MIN_OBS = 15

/** rows: one stock, oldest first: {date, open, high, low, close, adjOpen, adjClose, adjVolume, deliv, mkt} */
// measures: optional array that collects each day's figures, so a page can show them next to the limits
export function evaluate(rows, measures) {
  const n = rows.length, col = k => rows.map(r => r[k])
  const close = col('adjClose'), vol = col('adjVolume'), deliv = col('deliv')
  const ret = close.map((c, i) => i ? c / close[i - 1] - 1 : nan)
  const logv = vol.map(v => Math.log(Math.max(v, 1)))
  // the 20 days BEFORE day i, so a spike is never part of its own average
  const prev = (s, i, f) => { const w = s.slice(Math.max(0, i - WINDOW), i).filter(x => !Number.isNaN(x)); return w.length >= MIN_OBS ? f(w) : nan }
  const last = (s, i, k) => { if (i < k - 1) return nan; const w = s.slice(i - k + 1, i + 1); return w.some(Number.isNaN) ? nan : mean(w) }
  const out = [], pumps = [], hits = []
  for (let i = 0; i < n; i++) {
    const r = rows[i], R = ret[i], back = i >= 4 ? i - 4 : -1
    const volRatio = vol[i] / prev(vol, i, mean), volZ = (logv[i] - prev(logv, i, mean)) / prev(logv, i, std)
    const sigma = prev(ret, i, std), retZ = R / sigma, excessZ = (R - r.mkt) / sigma
    const dMean = prev(deliv, i, mean), dStd = prev(deliv, i, std)
    const gap = i ? r.adjOpen / close[i - 1] - 1 : nan
    const ret5 = i >= 5 ? close[i] / close[i - 5] - 1 : nan, ret3 = i >= 3 ? close[i] / close[i - 3] - 1 : nan
    const up5 = i >= 4 && ret.slice(i - 4, i + 1).every(x => x > 0)
    const vol5 = back < 0 ? nan : last(vol, i, 5) / prev(vol, back, mean)
    const drop5 = back < 0 ? nan : prev(deliv, back, mean) - last(deliv, i, 5)
    const add = (rule, sev, reason) => {
      const s = 100 * Math.min(1, Math.max(0, Number.isNaN(sev) ? 0 : sev))
      out.push({ i, date: r.date, rule, score: +fix(s), reason })
    }
    if (volRatio >= 5 || volZ >= 3)
      add('volume_spike', volRatio >= 5 ? 0.5 + (volRatio - 5) / 20 : 0.5, `Volume ${fix(volRatio, 1)}x its 20-day average (z=${fix(volZ, 1)})`)
    if (Math.abs(retZ) > 3 && Math.abs(excessZ) > 2)
      add('price_shock', 0.5 + (Math.abs(retZ) - 3) / 6, `Price ${pctPlus(R)} (${plus(retZ, 1)} sigma) while the tracked market moved ${pctPlus(r.mkt)}`)
    pumps[i] = up5 && ret5 > 0.15 && vol5 >= 2 && (Number.isNaN(drop5) || drop5 >= 10)
    if (pumps[i])
      add('pump', 0.6 + ret5, `5 straight up days, ${pctPlus(ret5, 0)} on ${fix(vol5, 1)}x volume` + (Number.isNaN(drop5) ? '' : `, delivery down ${fix(drop5)} pts`))
    if (r.deliv < dMean - 2 * dStd && volRatio >= 2)
      add('delivery_anomaly', 0.6, `Delivery ${fix(r.deliv)}% vs usual ${fix(dMean)}% on ${fix(volRatio, 1)}x volume (speculative churn)`)
    const near = [0.05, 0.1, 0.2].some(b => Math.abs(b - Math.abs(R)) <= 0.0025)
    hits[i] = near && ((Math.abs(r.close - r.high) <= 0.01 && R > 0) || (Math.abs(r.close - r.low) <= 0.01 && R < 0))
    measures?.push({ i, volRatio, volZ, move: R, moves: Math.abs(retZ), deliv: r.deliv, usualDeliv: dMean, gap, ret5, vol5, ret3, limitDays: hits[i] ? hits[i - 1] ? 2 : 1 : 0 })
    if (hits[i] && hits[i - 1]) add('circuit_streak', 0.7, `Second straight day closing at a ${pct(Math.abs(R), 0)} circuit`)
    if (Math.abs(gap) > 0.05) add('gap', 0.4 + Math.abs(gap) / 0.25, `Opened ${pctPlus(gap)} away from the previous close`)
    if (pumps.slice(Math.max(0, i - 5), i).some(Boolean) && ret3 <= -0.15)
      add('dump_after_pump', 0.9, `Fell ${pct(ret3, 0)} in 3 days right after a pump pattern`)
  }
  return out
}

// ---------- NSE price file ----------
export function parseCSV(text) {
  const rows = [[]]; let cell = '', quoted = false
  text = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false }
    else if (c === '"') quoted = true
    else if (c === ',') { rows.at(-1).push(cell); cell = '' }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]) }
    else if (c !== '\r') cell += c
  }
  rows.at(-1).push(cell)
  return rows.map(r => r.map(x => x.trim())).filter(r => r.some(Boolean))
}
const number = s => { const x = parseFloat(String(s ?? '').replace(/,/g, '')); return Number.isFinite(x) ? x : nan }
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
export function isoDate(s) {
  let m, y, mo, d
  if ((m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s))) [, y, mo, d] = m
  else if ((m = /^(\d\d?)-([a-z]{3})-(\d{4})$/i.exec(s))) { d = m[1]; mo = MONTHS.indexOf(m[2].toLowerCase()) + 1; y = m[3] }
  else if ((m = /^(\d\d?)[-/](\d\d?)[-/](\d{4})$/.exec(s))) [, d, mo, y] = m
  else return null
  const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`, t = ms(iso)
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === iso ? iso : null
}
const SERIES = ['EQ', 'BE', 'BZ', 'SM', 'ST', 'SZ'] // normal trading first; block deals (BL) and others are skipped

/** Reads the "Security-wise price, volume and deliverable" file that NSE's website gives. */
export function parseNSE(text) {
  const [head, ...body] = parseCSV(text)
  const names = (head || []).map(h => h.toLowerCase().replace(/\s+/g, ' '))
  const at = (...p) => names.findIndex(h => p.some(x => h.startsWith(x)))
  const c = { sym: at('symbol'), ser: at('series'), date: at('date'), open: at('open'), high: at('high'), low: at('low'),
    close: at('close'), vol: at('total traded quantity', 'ttl_trd_qnty', 'volume'), del: at('% dly qt', 'deliv_per') }
  const missing = [['date', 'Date'], ['open', 'Open Price'], ['high', 'High Price'], ['low', 'Low Price'], ['close', 'Close Price'], ['vol', 'Total Traded Quantity']].filter(([k]) => c[k] < 0).map(x => x[1])
  if (missing.length) throw Error(`This doesn’t look like NSE’s price file. Missing: ${missing.join(', ')}.`)
  const symbols = new Set(), days = new Map()
  for (const r of body) {
    const date = isoDate(r[c.date]), rank = c.ser < 0 ? 0 : SERIES.indexOf(r[c.ser])
    const row = { date, open: number(r[c.open]), high: number(r[c.high]), low: number(r[c.low]), close: number(r[c.close]), volume: number(r[c.vol]), deliv: c.del < 0 ? nan : number(r[c.del]), rank }
    if (!date || rank < 0 || !(row.close > 0) || !(row.open > 0) || Number.isNaN(row.volume)) continue
    if (c.sym >= 0) symbols.add(r[c.sym])
    if (!days.has(date) || rank < days.get(date).rank) days.set(date, row)
  }
  if (symbols.size > 1) throw Error(`This file has ${symbols.size} stocks. Download one stock at a time.`)
  const rows = [...days.values()].sort((a, b) => a.date < b.date ? -1 : 1)
  if (rows.length < 21) throw Error(`This file has ${rows.length} usable trading days. The rules need at least 21; choose 1Y on NSE’s page.`)
  return { symbol: [...symbols][0] || 'Your stock', rows }
}

// NSE's file is not adjusted for splits and bonuses. No NSE share can open this far below its last
// close in normal trading, so a fall that lands on a common ratio is treated as a split or bonus.
const RATIOS = [1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 20]
export function findSplits(rows) {
  const out = []
  for (let i = 1; i < rows.length; i++) {
    const ratio = rows[i - 1].close / rows[i].open
    if (ratio < 1.4) continue
    const factor = RATIOS.reduce((a, b) => Math.abs(Math.log(ratio / b)) < Math.abs(Math.log(ratio / a)) ? b : a)
    if (Math.abs(Math.log(ratio / factor)) < 0.1) out.push({ date: rows[i].date, factor })
  }
  return out
}
/** Same adjustment as dbt/models/intermediate/int_equity_adjusted.sql */
export function adjust(rows, splits, market = () => 0) {
  return rows.map((r, i) => {
    const f = splits.reduce((p, s) => r.date < s.date ? p * s.factor : p, 1)
    return { ...r, adjOpen: r.open / f, adjClose: r.close / f, adjVolume: r.volume * f, mkt: i ? market(rows[i - 1].date, r.date) : 0 }
  })
}

// ---------- how unusual is a day? ----------
/** The model's seven figures for each day, as features() in train_model.py; null while there is too little history */
export function dayFeatures(rows) {
  const vol = rows.map(r => r.adjVolume), close = rows.map(r => r.adjClose), kept = rows.map(r => r.deliv)
  const ret = close.map((c, i) => i ? c / close[i - 1] - 1 : nan), logv = vol.map(v => Math.log(Math.max(v, 1)))
  const range = rows.map(r => Math.log(Math.max((r.high - r.low) / r.close, 1e-4)))
  const prev = (s, i, back, f) => { const w = s.slice(Math.max(0, i - back - WINDOW + 1), Math.max(0, i - back + 1)).filter(x => !Number.isNaN(x)); return w.length >= MIN_OBS ? f(w) : nan }
  return rows.map((r, i) => {
    const sd = prev(ret, i, 1, std), drop = (prev(kept, i, 1, mean) - r.deliv) / prev(kept, i, 1, std)
    const x = [Math.abs(ret[i]) / sd, (logv[i] - prev(logv, i, 1, mean)) / prev(logv, i, 1, std), Number.isNaN(drop) ? 0 : drop,
      i ? Math.abs(r.adjOpen / close[i - 1] - 1) / sd : nan, range[i] - prev(range, i, 1, mean),
      i >= 5 ? Math.abs(close[i] / close[i - 5] - 1) / (prev(ret, i, 6, std) * Math.sqrt(5)) : nan,
      i >= 4 ? Math.log(mean(vol.slice(i - 4, i + 1)) / prev(vol, i, 6, mean)) : nan]
    return x.every(Number.isFinite) ? x.map(v => Math.min(10, Math.max(-10, v))) : null
  })
}
/** Isolation forest: ordinary days need many splits to single out, unusual ones only a few */
export function rarity(model, x) {
  let total = 0
  for (const t of model.trees) { let n = t[0]; while (n[0] >= 0) n = t[Math.fround(x[n[0]]) <= n[1] ? n[2] : n[3]]; total += n[1] }
  const m = model.sample, c = 2 * (Math.log(m - 1) + 0.5772156649) - 2 * (m - 1) / m
  return 2 ** (-total / model.trees.length / c)
}
/** {rank: share of training days this day is rarer than, why: each figure's part in it} */
export function judge(model, x) {
  const s = rarity(model, x), q = [...Array.from({ length: 99 }, (_, i) => i / 100), .985, .99, .995, .999, 1], r = model.ranks
  let k = r.findIndex(v => v > s); if (k < 0) k = r.length
  const rank = k === 0 ? 0 : k === r.length ? .999 : Math.min(.999, q[k - 1] + (s - r[k - 1]) / (r[k] - r[k - 1] || 1) * (q[k] - q[k - 1]))
  const part = x.map((_, i) => Math.max(0, s - rarity(model, x.map((v, j) => j === i ? model.typical[j] : v)))), sum = part.reduce((a, b) => a + b, 0) || 1
  return { score: s, rank, why: part.map(p => p / sum) }
}

/** A stock drawn by hand: 30 ordinary days, then the visitor's own. levels: price against the start (0.1 = 10% up);
 *  volumes: 1 = usual; kept: % of shares buyers kept. The ordinary days match the medians of eight real NSE stocks. */
export const DRAWN_FROM = 30
export function drawnStock({ levels, volumes, kept, sigma = 0.016, atLimit = false, jump = false }) {
  const z = Array.from({ length: DRAWN_FROM }, (_, i) => Math.sin(i * 2.4) + Math.sin(i * 5.1 + 1)), m = mean(z), s = std(z), unit = z.map(x => (x - m) / s)
  const usual = unit.map((_, i) => Math.exp(0.4 * unit[(i * 7 + 3) % DRAWN_FROM])), avg = mean(usual)
  let p = 100; const rows = []
  const push = (close, volume, deliv, calm) => {
    const i = rows.length, open = calm || !jump ? p : close, high = Math.max(open, close), low = Math.min(open, close)
    rows.push({ date: new Date(DAY * (20000 + i)).toISOString().slice(0, 10), open, close, high: atLimit && !calm ? high : high * 1.004, low: atLimit && !calm ? low : low * 0.996, volume, deliv }); p = close
  }
  unit.forEach((u, i) => push(p * (1 + sigma * u), 1e6 * usual[i] / avg, 58 + 7 * unit[(i * 11 + 5) % DRAWN_FROM], true))
  const base = p; levels.forEach((l, k) => push(base * (1 + l), 1e6 * volumes[k], kept, false))
  return adjust(rows, [])
}

// ---------- mutual funds ----------
/** mfapi.in rows (newest first, dd-mm-yyyy) to [{date, nav}], oldest first */
export const navRows = data => data.map(r => ({ date: isoDate(r.date), nav: +r.nav })).filter(r => r.date && r.nav > 0).sort((a, b) => a.date < b.date ? -1 : 1)
export function navOn(nav, date) { // latest NAV on or before the date
  let lo = 0, hi = nav.length
  while (lo < hi) { const m = (lo + hi) >> 1; if (nav[m].date <= date) lo = m + 1; else hi = m }
  return nav[lo - 1]
}
export function monthsBack(date, k) {
  const [y, m, d] = date.split('-').map(Number), t = y * 12 + m - 1 - k, Y = Math.floor(t / 12), M = t % 12
  const lastDay = new Date(Date.UTC(Y, M + 1, 0)).getUTCDate()
  return `${Y}-${String(M + 1).padStart(2, '0')}-${String(Math.min(d, lastDay)).padStart(2, '0')}`
}
export function fundStats(nav, riskFree = 0.065) {
  const now = nav.at(-1), back = k => { const p = navOn(nav, monthsBack(now.date, k)); return p ? now.nav / p.nav - 1 : nan }
  const yearly = k => (1 + back(k)) ** (12 / k) - 1, from = monthsBack(now.date, 12), day = []
  let peak = 0, fall = 0
  nav.forEach((r, i) => {
    peak = Math.max(peak, r.nav); fall = Math.min(fall, r.nav / peak - 1)
    if (i && r.date > from) day.push(r.nav / nav[i - 1].nav - 1)
  })
  const vol = std(day) * Math.sqrt(252)
  return { asOf: now.date, nav: now.nav, r1m: back(1), r3m: back(3), r6m: back(6), r1y: back(12), r3y: yearly(36), r5y: yearly(60),
    volatility: vol, maxFall: fall, sharpe: (mean(day) * 252 - riskFree) / vol }
}
/** A fixed amount on the same day of every month, bought at the next available NAV */
export function sip(nav, amount, start) {
  const flows = [], points = [], end = nav.at(-1); let units = 0, i = 0
  const first = nav[0].date > start ? nav[0].date : start
  for (let k = 0; ; k++) {
    const due = monthsBack(first, -k)
    if (due > end.date) break
    while (nav[i].date < due) i++
    units += amount / nav[i].nav; flows.push([nav[i].date, -amount])
    points.push({ date: nav[i].date, invested: amount * flows.length, value: units * nav[i].nav })
  }
  const invested = amount * flows.length, value = units * end.nav
  points.push({ date: end.date, invested, value })
  return { first, months: flows.length, invested, value, points, rate: flows.length > 1 ? xirr([...flows, [end.date, value]]) : null }
}

// ---------- portfolio ----------
/** flows: [[date, amount]], money invested negative. Returns null when there is no answer. */
export function xirr(flows, lo = -0.9999, hi = 100, tol = 1e-10) {
  flows = [...flows].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)
  if (!flows.some(f => f[1] < 0) || !flows.some(f => f[1] > 0)) return null
  const t0 = ms(flows[0][0]), npv = r => flows.reduce((s, [d, cf]) => s + cf / (1 + r) ** (Math.round((ms(d) - t0) / DAY) / 365), 0)
  let fLo = npv(lo)
  if (fLo * npv(hi) > 0) return null
  for (let i = 0; i < 300; i++) {
    const mid = (lo + hi) / 2, f = npv(mid)
    if (Math.abs(f) < tol || hi - lo < tol) return mid
    if (fLo * f < 0) hi = mid; else { lo = mid; fLo = f }
  }
  return (lo + hi) / 2
}
/** trades: {id, kind, side, qty, price, date}; prices: {id: {price, date}} */
export function holdings(trades, prices) {
  const by = new Map()
  for (const t of trades) {
    const h = by.get(t.id) || { id: t.id, kind: t.kind, qty: 0, bought: 0, cost: 0 }
    if (t.side === 'sell') h.qty -= t.qty; else { h.qty += t.qty; h.bought += t.qty; h.cost += t.qty * t.price }
    by.set(t.id, h)
  }
  const list = [...by.values()].filter(h => h.qty > 1e-6).map(h => {
    const avg = h.cost / h.bought, price = prices[h.id]?.price ?? null, value = price == null ? null : h.qty * price
    return { id: h.id, kind: h.kind, qty: h.qty, avg, invested: h.qty * avg, price, value, gain: value == null ? null : value - h.qty * avg }
  })
  const priced = list.every(h => h.value != null), total = list.reduce((s, h) => s + (h.value || 0), 0), invested = list.reduce((s, h) => s + h.invested, 0)
  list.forEach(h => { h.weight = priced && total ? h.value / total : null })
  return { list, priced, invested, value: priced ? total : null }
}
export function portfolioXirr(trades, value, today) {
  return xirr([...trades.map(t => [t.date, (t.side === 'sell' ? 1 : -1) * t.qty * t.price]), ...(value ? [[today, value]] : [])])
}
