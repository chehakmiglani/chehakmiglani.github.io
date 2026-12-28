import * as E from './engine.js'

const $ = id => document.getElementById(id)
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const num = (n, d = 2) => n.toLocaleString('en-IN', { maximumFractionDigits: d })
const rs = n => (n < 0 ? '−₹' : '₹') + num(Math.abs(n), Math.abs(n) < 1000 ? 2 : 0)
const pc = (x, sign = true) => x == null || !Number.isFinite(x) ? '–' : (x < 0 ? '−' : sign && x > 0 ? '+' : '') + (Math.abs(x) * 100).toFixed(1) + '%'
const compact = n => n >= 1e7 ? (n / 1e7).toFixed(1) + ' crore' : n >= 1e5 ? (n / 1e5).toFixed(1) + ' lakh' : num(Math.round(n))
const day = (s, o = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' })
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }
const stat = (v, l) => `<div><strong>${v}</strong><span>${l}</span></div>`

// ---------- charts ----------
const redraw = new Map()
/** lines: [{values, color, name}] on one shared scale; optional volume bars and flagged days */
function chart(el, { dates, lines, volume, flags = new Map(), fmt, tip, label }) {
  const draw = () => {
    const W = el.clientWidth, H = volume ? 380 : 300; if (!W) return
    const L = 58, R = 10, T = 26, PB = volume ? 250 : 262, VT = 280, VB = 350, n = dates.length - 1
    const all = lines.flatMap(l => l.values); let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * .08 || 1; lo -= pad; hi += pad
    const x = i => L + i / n * (W - L - R), y = v => PB - (v - lo) / (hi - lo) * (PB - T)
    const step = 10 ** Math.floor(Math.log10((hi - lo) / 4)), k = step * [1, 2, 5, 10].find(m => (hi - lo) / (step * m) <= 5)
    let g = ''
    for (let v = Math.ceil(lo / k) * k; v < hi; v += k) g += `<path d="M${L} ${y(v)}H${W - R}" stroke="#24314e"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${num(+v.toFixed(2))}</text>`
    const ticks = W < 560 ? 3 : 6
    for (let t = 0; t < ticks; t++) { const i = Math.round(n * t / (ticks - 1)); g += `<text x="${x(i)}" y="${H - 8}" text-anchor="${t ? t === ticks - 1 ? 'end' : 'middle' : 'start'}">${day(dates[i], { month: 'short', year: 'numeric' })}</text>` }
    if (volume) { const vm = Math.max(...volume), bw = Math.max(1, (W - L - R) / n * .6); g += volume.map((v, i) => `<rect x="${x(i) - bw / 2}" y="${VB - v / vm * (VB - VT)}" width="${bw}" height="${v / vm * (VB - VT)}" fill="#5d7099"/>`).join('') }
    for (const l of lines) g += `<path d="M${l.values.map((v, i) => x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('L')}" fill="none" stroke="${l.color}" stroke-width="2" stroke-linejoin="round"/>`
    for (const i of flags.keys()) { const cx = x(i), cy = Math.max(y(lines[0].values[i]) - 8, 14); g += `<path d="M${cx} ${cy - 12}l7 12h-14z" fill="#d28e05" stroke="#111a2e" stroke-width="2"/>` }
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(label)}" font-size="12.5" fill="#a3b0c8">${g}<path class="x" stroke="#a3b0c8" stroke-dasharray="3 3"/></svg><div class="tip"></div>`
    const svg = el.firstChild, box = el.lastChild
    svg.onpointermove = e => {
      const r = svg.getBoundingClientRect(), i = Math.min(n, Math.max(0, Math.round((e.clientX - r.left - L) / (W - L - R) * n)))
      svg.querySelector('.x').setAttribute('d', `M${x(i)} ${T}V${volume ? VB : PB}`)
      box.innerHTML = `<strong>${day(dates[i])}</strong><br>` + (tip ? tip(i) : lines.map(l => `${esc(l.name)}: ${fmt(l.values[i])}`).join('<br>'))
      box.style.display = 'block'
      const w = box.offsetWidth; box.style.left = Math.max(0, x(i) + w + 16 > W ? x(i) - w - 12 : x(i) + 12) + 'px'
    }
    svg.onpointerleave = () => { box.style.display = 'none'; svg.querySelector('.x').removeAttribute('d') }
  }
  redraw.set(el.id, draw); draw()
}
let width = innerWidth
addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; redraw.forEach((f, id) => { if ($(id)) f(); else redraw.delete(id) }) } })
const key = (color, text) => `<span><svg width="18" height="8"><path d="M0 4h18" stroke="${color}" stroke-width="2"/></svg>${esc(text)}</span>`

// ---------- live fund prices ----------
const API = 'https://api.mfapi.in/mf', NIFTY = 120716 // UTI Nifty 50 Index Fund, Direct, Growth
const cache = new Map()
const getJSON = url => fetch(url, { signal: AbortSignal.timeout(20000) }).then(r => { if (!r.ok) throw Error(r.status); return r.json() })
const retry = f => f().catch(() => new Promise(r => setTimeout(r, 800)).then(f))
function fund(code) {
  if (!cache.has(code)) {
    // The date range matters: the service's saved copy of the plain address often lacks the header
    // that lets a web page read it, and the browser then blocks the prices.
    const p = retry(() => getJSON(`${API}/${encodeURIComponent(code)}?startDate=1990-01-01&endDate=${today()}`))
      .then(j => { const nav = E.navRows(j.data || []); if (nav.length < 2) throw Error('no prices'); return { code: String(code), name: j.meta.scheme_name, category: j.meta.scheme_category, nav } })
    p.catch(() => cache.delete(code)); cache.set(code, p)
  }
  return cache.get(code)
}
/** A search box that offers matching funds */
function fundSearch(host, label, onPick) {
  host.classList.add('find')
  host.innerHTML = `<label>${label}<input type="search" autocomplete="off" placeholder="For example, HDFC Flexi Cap Direct Growth"></label><div class="results" role="group" aria-label="Matching funds" hidden></div>`
  const input = host.querySelector('input'), list = host.querySelector('.results'); let timer, turn = 0
  const say = t => { list.innerHTML = `<p class="muted">${t}</p>`; list.hidden = false }
  input.oninput = () => {
    clearTimeout(timer); const q = input.value.trim(), mine = ++turn; host.dataset.code = ''
    if (q.length < 3) { list.hidden = true; return }
    timer = setTimeout(async () => {
      say('Searching…')
      try {
        const found = await retry(() => getJSON(`${API}/search?q=${encodeURIComponent(q)}`))
        if (mine !== turn) return
        if (!found.length) return say('No fund found. Try fewer words, such as the fund house and type.')
        // most people hold a growth plan, so list those first
        const rank = s => (/growth/i.test(s.schemeName) ? 0 : 2) + (/direct/i.test(s.schemeName) ? 0 : 1)
        list.innerHTML = found.sort((a, b) => rank(a) - rank(b)).slice(0, 40).map(s => `<button type="button" data-c="${s.schemeCode}">${esc(s.schemeName)}</button>`).join(''); list.hidden = false
      } catch { if (mine === turn) say('Couldn’t reach the fund price service. Check your connection and try again.') }
    }, 300)
  }
  list.onclick = e => { const b = e.target.closest('button'); if (!b) return; turn++; input.value = b.textContent; host.dataset.code = b.dataset.c; list.hidden = true; onPick(b.dataset.c, b.textContent) }
  host.onkeydown = e => { if (e.key === 'Escape') list.hidden = true; if (e.key === 'Enter' && e.target === input) e.preventDefault() }
  document.addEventListener('pointerdown', e => { if (!host.contains(e.target)) list.hidden = true })
}

// ---------- check a stock ----------
const RULES = {
  volume_spike: ['Heavy trading', 'Far more shares changed hands than usual.'],
  price_shock: ['Sudden price move', 'The price moved much more than this stock normally does, and the market didn’t.'],
  delivery_anomaly: ['Mostly day-trading', 'Few buyers kept the shares, so much of the trading was short-term.'],
  gap: ['Price jump at opening', 'It opened well away from the previous close, often because of news overnight.'],
  circuit_streak: ['Repeated price limit', 'It ended two days in a row at what looks like NSE’s daily price limit.'],
  pump: ['Possible pump', 'It rose five days running on heavy trading, with fewer buyers keeping the shares.'],
  dump_after_pump: ['Fall after a possible pump', 'The price dropped sharply just after a pump pattern.'],
}
// The engine's reasons match the Python project word for word; visitors get them without the statistics terms
const plainly = (t, market) => t.replace(/ \(z=[^)]*\)/, '').replace(/ \([+-]([\d.]+) sigma\)/, ', $1 times its normal daily move,').replace('the tracked market', market)
  .replace(' (speculative churn)', '').replace('Fell -', 'Fell ').replace(/^Delivery (\d+)% vs usual (\d+)% on ([\d.]+x) volume/, 'Buyers kept $1% of the shares, against the usual $2%, on $3 the usual volume').replace(/(\d)x /g, '$1 times ')
const SERIOUS = ['pump', 'dump_after_pump'], RECENT = 20
let demo, stockTurn = 0

async function showStock({ symbol, rows, splits, market, sample }) {
  const mine = ++stockTurn, found = splits || E.findSplits(rows)
  let hasMarket = true
  if (!market) {
    $('stockOut').innerHTML = '<p class="card muted" role="status">Checking each day…</p>'
    try { const { nav } = await fund(NIFTY); market = (a, b) => { const p = E.navOn(nav, a), q = E.navOn(nav, b); return p && q ? q.nav / p.nav - 1 : 0 } }
    catch { market = () => 0; hasMarket = false }
    if (mine !== stockTurn) return
  }
  render(true)
  function render(useSplits) {
    const adj = E.adjust(rows, useSplits ? found : [], market), alerts = E.evaluate(adj), n = rows.length
    const recent = alerts.filter(a => a.i >= n - RECENT), days = new Map()
    alerts.forEach(a => days.set(a.i, [...(days.get(a.i) || []), a]))
    const recentDays = new Set(recent.map(a => a.i)).size, serious = recent.some(a => SERIOUS.includes(a.rule)), older = alerts.some(a => SERIOUS.includes(a.rule))
    const kinds = [...new Set(recent.map(a => a.rule))]
    const title = serious ? 'Be careful: this looks like a pump pattern' : recent.length ? `${recentDays} unusual ${recentDays === 1 ? 'day' : 'days'} in the last ${RECENT} trading days` : `Nothing unusual in the last ${RECENT} trading days`
    const body = (recent.length ? kinds.map(k => RULES[k][1]).join(' ') : 'Recent trading looks normal for this stock.') + (!serious && older ? ' Earlier in this period it did show a pump pattern.' : '')
    const change = adj.at(-1).adjClose / adj[0].adjClose - 1
    const list = [...days].sort((a, b) => b[0] - a[0])
    $('stockOut').innerHTML = `
      <div class="card"><p class="muted">${esc(symbol)}${sample ? ' (made-up company)' : ''} · ${day(rows[0].date)} to ${day(rows.at(-1).date)}</p>
        <div class="verdict ${recent.length ? 'warn' : ''}" style="margin-top:10px" role="status"><h2>${title}</h2><p>${body}</p></div>
        <div class="stats">${stat(rs(rows.at(-1).close), 'last closing price')}${stat(pc(change), 'price change in this period')}${stat(days.size, `unusual days out of ${n}`)}</div>
        ${found.length ? `<p class="note">${found.map(s => `${sample ? 'There was' : 'This looks like'} a share split or bonus on ${day(s.date)}: 1 old share became ${num(s.factor)}.`).join(' ')} ${useSplits ? 'Older prices are adjusted, so it isn’t mistaken for a crash.' : 'Older prices are not adjusted, so it looks like a crash.'} <button class="plain" id="splitBtn">${useSplits ? 'Show without the adjustment' : 'Adjust the prices'}</button></p>` : ''}
        ${hasMarket ? '' : '<p class="note">The market comparison couldn’t load, so some “sudden price move” days may be moves the whole market made.</p>'}
      </div>
      <div class="card"><div class="head"><h2>Price and trading volume</h2><div class="legend">${key('#338ced', 'Closing price')}<span><svg width="12" height="11"><path d="M6 0l6 11H0z" fill="#d28e05"/></svg>Unusual day</span><span><svg width="10" height="10"><path d="M1 0h3v10H1zM6 4h3v6H6z" fill="#5d7099"/></svg>Volume</span></div></div><div class="chart" id="stockChart"></div></div>
      <div class="card"><h2>${list.length ? 'Why each day was flagged' : 'No days were flagged'}</h2>
        ${list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>What stood out</th><th>Details</th><th class="n">Strength</th></tr></thead><tbody id="stockRows"></tbody></table></div><button id="more" style="margin-top:12px">Show all ${list.length} days</button>` : '<p class="muted" style="margin-top:6px">None of the seven rules found anything in this period.</p>'}
      </div>
      ${sample ? '' : `<div class="card"><h2>What to check next</h2><p style="margin-top:6px">Look for company news on the flagged days. A big move with a clear announcement behind it is less worrying than one with no news.</p><p style="margin-top:10px"><a href="https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(symbol)}" target="_blank" rel="noopener">See ${esc(symbol)}’s announcements on NSE</a></p></div>`}`
    const fill = all => { const b = $('stockRows'); if (!b) return; const part = all ? list : list.slice(0, 8); b.innerHTML = part.map(([i, as]) => `<tr><td class="d" data-l="Date">${day(rows[i].date)}</td><td data-l="What stood out">${as.map(a => RULES[a.rule][0]).join('<br>')}</td><td class="why">${as.map(a => esc(plainly(a.reason, sample ? 'the market' : 'the Nifty 50'))).join('<br>')}</td><td class="n" data-l="Strength">${Math.max(...as.map(a => a.score))} / 100</td></tr>`).join(''); $('more').hidden = all || list.length <= 8 }
    fill(false); if ($('more')) $('more').onclick = () => fill(true)
    if ($('splitBtn')) $('splitBtn').onclick = () => { render(!useSplits); $('splitBtn').focus() }
    chart($('stockChart'), { dates: rows.map(r => r.date), lines: [{ values: adj.map(r => r.adjClose), color: '#338ced', name: 'Price' }], volume: adj.map(r => r.adjVolume), flags: days,
      label: `Closing price and volume for ${symbol}, with ${days.size} unusual days marked. The table below lists them.`,
      tip: i => `Price ${rs(adj[i].adjClose)}<br>Volume ${compact(adj[i].adjVolume)}${Number.isNaN(rows[i].deliv) ? '' : `<br>Kept by buyers ${rows[i].deliv.toFixed(0)}%`}` + (days.get(i) || []).map(a => `<br>▲ ${RULES[a.rule][0]}`).join('') })
  }
  $('stockOut').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
async function readStock(file) {
  $('fileErr').textContent = ''
  if (!file) return
  try {
    if (file.size > 5e6) throw Error('This file is too big to be one stock’s price file.')
    const s = E.parseNSE(await file.text()); $('sample').value = ''; await showStock(s)
  } catch (e) { stockTurn++; $('stockOut').innerHTML = ''; $('fileErr').textContent = e.message }
}
function showSample(name, until = '9999') {
  const s = demo.stocks.find(s => s.name === name); if (!s) return
  $('sample').value = name; $('fileErr').textContent = ''
  const rows = demo.dates.map((date, i) => ({ date, open: s.open[i], high: s.high[i], low: s.low[i], close: s.close[i], volume: s.volume[i], deliv: s.deliv[i] })).filter(r => r.date <= until)
  const mk = new Map(demo.dates.map((d, i) => [d, demo.market[i]]))
  showStock({ symbol: name, rows, splits: s.splits, market: (_, d) => mk.get(d), sample: true })
}
$('pick').onclick = () => $('file').click()
$('file').onchange = e => { readStock(e.target.files[0]); e.target.value = '' }
const drop = $('drop')
drop.ondragover = e => { e.preventDefault(); drop.classList.add('over') }
drop.ondragleave = () => drop.classList.remove('over')
drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); readStock(e.dataTransfer.files[0]) }
fetch('data.json').then(r => { if (!r.ok) throw Error(r.status); return r.json() }).then(d => {
  demo = d
  $('sample').innerHTML = '<option value="">Choose one</option>' + d.stocks.map(s => `<option>${esc(s.name)}</option>`).join('')
  $('sample').onchange = e => showSample(e.target.value)
  $('exPump').onclick = () => showSample('Sample Wind Power', '2025-06-16') // stop just after the crash, as someone checking that week would see it
  $('exSplit').onclick = () => showSample(d.stocks.find(s => s.splits.some(x => x.factor >= 2)).name)
}).catch(() => { $('sample').closest('.card').innerHTML = '<p class="muted">The made-up examples didn’t load. Refresh the page to try them.</p>' })

// ---------- check a fund ----------
let fundTurn = 0
async function showFund(code) {
  const mine = ++fundTurn, out = $('fundOut')
  out.innerHTML = '<p class="card muted" role="status">Loading prices…</p>'
  let f, idx
  try { [f, idx] = await Promise.all([fund(code), fund(NIFTY).catch(() => null)]) } catch { if (mine === fundTurn) out.innerHTML = '<p class="card error" role="alert">Couldn’t load this fund’s prices. Try again, or choose another fund.</p>'; return }
  if (mine !== fundTurn) return
  const s = E.fundStats(f.nav), b = idx && E.fundStats(idx.nav), same = String(code) === String(NIFTY)
  const old = (Date.now() - Date.parse(s.asOf)) / 864e5 > 30
  const rows = [['1 month', 'r1m'], ['6 months', 'r6m'], ['1 year', 'r1y'], ['3 years, per year', 'r3y'], ['5 years, per year', 'r5y'], ['Biggest fall from a high', 'maxFall'], ['Ups and downs in a year', 'volatility']]
  const swing = b && !same && Number.isFinite(s.volatility) ? s.volatility / b.volatility : null
  out.innerHTML = `
    <div class="card"><p class="muted">${esc(f.category || '')}</p><h2>${esc(f.name)}</h2>
      ${old ? `<p class="note">This fund’s last price is from ${day(s.asOf)}. It may have closed or merged.</p>` : ''}
      <div class="stats">${stat('₹' + num(s.nav, 4), `price of one unit, ${day(s.asOf)}`)}${stat(pc(s.r1y), 'last year')}${stat(pc(s.r5y), 'per year over 5 years')}${stat(pc(s.maxFall), 'biggest fall from a high')}</div>
      ${swing ? `<p style="margin-top:14px">${swing < .8 ? 'Its price has moved up and down <strong>less</strong> than the Nifty 50 over the last year.' : swing > 1.2 ? 'Its price has moved up and down <strong>more</strong> than the Nifty 50 over the last year.' : 'Its price has moved up and down <strong>about as much</strong> as the Nifty 50 over the last year.'}</p>` : ''}
    </div>
    <div class="card"><div class="head"><h2>₹10,000 invested at the start</h2><label>Period <select id="fSpan"><option value="12">1 year</option><option value="36">3 years</option><option value="60">5 years</option><option value="0">Since it began</option></select></label></div>
      <div class="legend">${key('#338ced', 'This fund')}${b && !same ? key('#e76624', 'Nifty 50 index fund') : ''}</div><div class="chart" id="fundChart"></div></div>
    <div class="card"><h2>Monthly investment (SIP) calculator</h2><p class="muted">What a fixed amount every month in this fund would be worth now.</p>
      <div class="row" style="margin-top:12px"><label>Each month (₹) <input id="sAmt" type="number" inputmode="numeric" min="100" max="10000000" step="100" value="5000"></label><label>Starting <input id="sFrom" type="date" min="${f.nav[0].date}" max="${s.asOf}"></label></div><div class="stats" id="sOut" role="status"></div></div>
    <div class="card"><h2>All figures</h2><div class="scroll"><table><thead><tr><th></th><th class="n">This fund</th>${b && !same ? '<th class="n">Nifty 50 index fund</th>' : ''}</tr></thead><tbody>${rows.map(([l, k]) => `<tr><td>${l}</td><td class="n">${pc(s[k], k !== 'volatility')}</td>${b && !same ? `<td class="n">${pc(b[k], k !== 'volatility')}</td>` : ''}</tr>`).join('')}</tbody></table></div>
      <p class="muted" style="margin-top:10px">“–” means the fund is too new for that period. The Nifty 50 column is UTI Nifty 50 Index Fund, Direct Growth. For plans that pay out income (IDCW), these returns leave out the payouts. Past returns don’t predict future ones.</p></div>`
  const span = () => {
    const k = +$('fSpan').value, end = s.asOf, from = k ? E.monthsBack(end, k) : f.nav[0].date
    let pts = f.nav.filter(r => r.date >= from); const useIdx = b && !same && E.navOn(idx.nav, pts[0].date)
    if (pts.length > 700) { const skip = Math.ceil(pts.length / 700); pts = pts.filter((_, i) => i % skip === 0 || i === pts.length - 1) }
    const lines = [{ name: 'This fund', color: '#338ced', values: pts.map(r => 1e4 * r.nav / pts[0].nav) }]
    if (useIdx) lines.push({ name: 'Nifty 50 index fund', color: '#e76624', values: pts.map(r => 1e4 * E.navOn(idx.nav, r.date).nav / useIdx.nav) })
    if (pts.length > 1) chart($('fundChart'), { dates: pts.map(r => r.date), lines, fmt: rs, label: `Growth of ₹10,000: ${lines.map(l => `${l.name} ended at ${rs(l.values.at(-1))}`).join(', ')}` })
  }
  const calc = () => {
    const amt = +$('sAmt').value, from = $('sFrom').value
    if (!(amt >= 100 && amt <= 1e7) || !from || from > s.asOf) { $('sOut').innerHTML = `<span>Enter at least ₹100 a month and a date before ${day(s.asOf)}.</span>`; return }
    const r = E.sip(f.nav, amt, from)
    $('sOut').innerHTML = stat(rs(r.invested), `invested over ${r.months} ${r.months === 1 ? 'payment' : 'payments'}`) + stat(rs(r.value), 'worth now') + stat(rs(r.value - r.invested), r.value < r.invested ? 'loss' : 'profit') + (r.months >= 12 ? stat(pc(r.rate), 'yearly return') : '')
  }
  const wish = E.monthsBack(s.asOf, 60); $('sFrom').value = wish < f.nav[0].date ? f.nav[0].date : wish
  $('fSpan').onchange = span; $('sAmt').oninput = calc; $('sFrom').onchange = calc; span(); calc()
}
fundSearch($('fundFind'), 'Fund name', showFund)

// ---------- my portfolio ----------
const STORE = 'india-market-check-portfolio'
let P = { trades: [], prices: {}, names: {} }, live = {}, portTurn = 0
const valid = t => t && ['equity', 'mutual_fund'].includes(t.kind) && ['buy', 'sell'].includes(t.side) && typeof t.id === 'string' && t.id && t.qty > 0 && t.price > 0 && E.isoDate(t.date)
try { const s = JSON.parse(localStorage.getItem(STORE)); if (s?.trades?.every(valid)) P = { trades: s.trades, prices: s.prices || {}, names: s.names || {} } } catch { /* storage is off or damaged: start empty */ }
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(P)) } catch { $('pMsg').textContent = 'This browser won’t store your trades. Use “Save to a file” before you leave.' } }
const label = id => P.names[id] || id
/** The day a sale goes past what was held, or null */
const oversold = trades => { const q = {}; for (const t of [...trades].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.side === 'sell' ? 1 : -1)) { q[t.id] = (q[t.id] || 0) + (t.side === 'sell' ? -t.qty : t.qty); if (q[t.id] < -1e-6) return t } return null }

async function loadPrices() {
  const mine = ++portTurn, ids = [...new Set(P.trades.filter(t => t.kind === 'mutual_fund').map(t => t.id))]
  drawPortfolio(ids.some(id => !live[id]))
  await Promise.all(ids.filter(id => !live[id]).map(id => fund(id).then(f => { live[id] = { price: f.nav.at(-1).nav, date: f.nav.at(-1).date }; P.names[id] = f.name }).catch(() => {})))
  if (mine === portTurn && ids.length) { save(); drawPortfolio(false) }
}
function drawPortfolio(loading) {
  const out = $('portOut'), prices = { ...P.prices, ...live }, h = E.holdings(P.trades, prices)
  if (!P.trades.length) { out.innerHTML = '<div class="card"><h2>No trades yet</h2><p class="muted" style="margin-top:6px">Add your first trade above, or try the example.</p></div>'; return }
  const rate = h.priced ? E.portfolioXirr(P.trades, h.value, today()) : null, start = P.trades.map(t => t.date).sort()[0], young = (Date.parse(today()) - Date.parse(start)) / 864e5 < 365
  const top = h.priced && h.list.length > 1 ? h.list.reduce((a, b) => b.weight > a.weight ? b : a) : null
  const wait = h.list.filter(x => x.price == null)
  out.innerHTML = `
    <div class="card"><h2>Your portfolio</h2>
      <div class="stats">${stat(rs(h.invested), 'invested in what you hold')}${stat(h.priced ? rs(h.value) : '–', 'worth now')}${stat(h.priced ? rs(h.value - h.invested) : '–', h.priced && h.invested ? `${h.value < h.invested ? 'loss' : 'profit'} (${pc((h.value - h.invested) / h.invested)})` : 'profit')}${stat(pc(rate), 'yearly return')}</div>
      ${wait.length ? `<p class="note">${loading ? 'Loading fund prices…' : `Enter today’s price for ${wait.map(x => esc(label(x.id))).join(', ')} to see your totals.`}</p>` : ''}
      ${rate != null && young ? '<p class="note">You’ve been investing for less than a year, so the yearly return can look extreme. Trust the profit figure more.</p>' : ''}
      ${top && top.weight > .4 ? `<p class="note">${pc(top.weight, false)} of your money is in ${esc(label(top.id))}. If it falls, your whole portfolio feels it.</p>` : ''}
    </div>
    ${h.list.length ? `<div class="card"><h2>What you hold</h2><div class="scroll"><table class="stack"><thead><tr><th>Holding</th><th class="n">Quantity</th><th class="n">Average cost</th><th class="n">Price now</th><th class="n">Worth</th><th class="n">Profit</th><th style="min-width:110px">Share of total</th></tr></thead><tbody>${h.list.map(x => `<tr><td data-l="Holding">${esc(label(x.id))}</td><td class="n" data-l="Quantity">${num(x.qty, 3)}</td><td class="n" data-l="Average cost">${rs(x.avg)}</td><td class="n" data-l="Price now">${x.kind === 'equity' ? `<input type="number" inputmode="decimal" min="0.0001" step="any" style="width:115px" data-p="${esc(x.id)}" value="${x.price ?? ''}" aria-label="Price now for ${esc(label(x.id))}">` : x.price == null ? '–' : rs(x.price)}</td><td class="n" data-l="Worth">${x.value == null ? '–' : rs(x.value)}</td><td class="n" data-l="Profit">${x.gain == null ? '–' : `${rs(x.gain)}<br><span class="muted">${pc(x.gain / x.invested)}</span>`}</td><td data-l="Share of total">${x.weight == null ? '–' : `<span>${pc(x.weight, false)}<span class="bar" style="width:${(x.weight * 100).toFixed(1)}%;min-width:4px"></span></span>`}</td></tr>`).join('')}</tbody></table></div><p class="muted" style="margin-top:10px">Fund prices update by themselves. Type stock prices in yourself.</p></div>` : ''}
    <div class="card"><h2>Your trades</h2><div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Trade</th><th class="n">Quantity</th><th class="n">Price</th><th></th></tr></thead><tbody>${P.trades.map((t, i) => [t, i]).sort((a, b) => a[0].date < b[0].date ? 1 : -1).map(([t, i]) => `<tr><td class="d" data-l="Date">${day(t.date)}</td><td data-l="${t.side === 'sell' ? 'Sold' : 'Bought'}"><span>${t.side === 'sell' ? 'Sold' : 'Bought'} ${esc(label(t.id))}</span></td><td class="n" data-l="Quantity">${num(t.qty, 3)}</td><td class="n" data-l="Price">${rs(t.price)}</td><td class="n" data-l=""><button class="plain" data-x="${i}" aria-label="Remove the ${esc(label(t.id))} trade of ${day(t.date)}">Remove</button></td></tr>`).join('')}</tbody></table></div></div>`
}
$('portOut').addEventListener('change', e => { const id = e.target.dataset.p; if (!id) return; const v = +e.target.value; if (v > 0) P.prices[id] = { price: v, date: today() }; else delete P.prices[id]; save(); drawPortfolio(false) })
$('portOut').addEventListener('click', e => {
  const x = e.target.dataset.x; if (x == null) return
  const rest = P.trades.filter((_, i) => i !== +x), bad = oversold(rest)
  if (bad) { $('pMsg').textContent = `Remove the sale of ${label(bad.id)} on ${day(bad.date)} first.`; return }
  P.trades = rest; $('pMsg').textContent = 'Trade removed.'; save(); drawPortfolio(false)
})
const isFund = () => $('tKind').value === 'mutual_fund'
async function autoPrice() {
  const code = $('tFund').dataset.code, d = $('tDate').value; if (!isFund() || !code || !d) return
  try { const f = await fund(code), r = E.navOn(f.nav, d); if ($('tFund').dataset.code === code && $('tDate').value === d && r) { $('tPrice').value = r.nav; $('tHint').textContent = `Filled in the fund’s price on ${day(r.date)}. Change it if your statement says something else.` } } catch { /* they can type it */ }
}
function kind() {
  const f = isFund(); $('tNameL').hidden = f; $('tFund').hidden = !f
  $('tQtyL').textContent = f ? 'Number of units' : 'Number of shares'; $('tPriceL').textContent = f ? 'Price per unit (₹)' : 'Price per share (₹)'
  $('tHint').textContent = f ? 'Pick the fund and date, and the price fills in by itself.' : 'If the stock has split since you bought it, enter the number of shares you have now and divide the price to match.'
}
fundSearch($('tFund'), 'Fund name', autoPrice); $('tKind').onchange = kind; $('tDate').onchange = autoPrice; $('tDate').max = today(); kind()
$('trade').onsubmit = e => {
  e.preventDefault(); const f = isFund(), id = f ? $('tFund').dataset.code : $('tName').value.trim().toUpperCase(), err = t => { $('tErr').textContent = t }
  if (!id) return err(f ? 'Choose a fund from the search results.' : 'Enter the stock’s name.')
  const t = { id, kind: f ? 'mutual_fund' : 'equity', side: $('tSide').value, qty: +$('tQty').value, price: +$('tPrice').value, date: $('tDate').value }
  if (t.date > today()) return err('The date is in the future.')
  const other = P.trades.find(x => x.id === id && x.kind !== t.kind); if (other) return err('That name is already used by a different kind of holding.')
  if (!valid(t)) return err('Check the date, quantity and price.')
  if (oversold([...P.trades, t])) return err('That sale is for more than you held on that date. Add the purchase first.')
  if (f) P.names[id] = $('tFund').querySelector('input').value
  P.trades.push(t); err(''); $('tQty').value = ''; $('tPrice').value = ''; $('pMsg').textContent = ''; save(); loadPrices()
}
const replaceOk = () => !P.trades.length || confirm(`This replaces your ${P.trades.length} saved ${P.trades.length === 1 ? 'trade' : 'trades'}. Continue?`)
const HEAD = 'owner,txn_date,instrument,asset_type,txn_type,quantity,price'
function load(trades, prices = {}, msg) { P = { trades, prices, names: {} }; $('pMsg').textContent = msg; save(); loadPrices() }
$('pSample').onclick = () => {
  if (!replaceOk()) return
  const t = (date, id, kind, side, qty, price) => ({ date, id, kind, side, qty, price })
  load([t('2024-06-10', 'EXAMPLE BANK', 'equity', 'buy', 40, 610), t('2024-09-02', 'EXAMPLE FOODS', 'equity', 'buy', 50, 445), t('2025-02-03', 'EXAMPLE FOODS', 'equity', 'sell', 20, 470), t('2024-06-05', '122639', 'mutual_fund', 'buy', 125, 80), t('2025-06-05', '122639', 'mutual_fund', 'buy', 110, 90)], { 'EXAMPLE BANK': { price: 790, date: today() }, 'EXAMPLE FOODS': { price: 415, date: today() } }, 'Example loaded. The two stocks are made up; the fund’s price is live.')
}
$('pExport').onclick = () => {
  if (!P.trades.length) { $('pMsg').textContent = 'There are no trades to save yet.'; return }
  const q = s => /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[HEAD, ...P.trades.map(t => ['me', t.date, q(t.id), t.kind, t.side, t.qty, t.price].join(','))].join('\n') + '\n'], { type: 'text/csv' })); a.download = 'my-portfolio.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4)
  $('pMsg').textContent = 'Saved your trades. Today’s stock prices aren’t in the file.'
}
$('pImport').onclick = () => $('pFile').click()
$('pFile').onchange = async e => {
  const file = e.target.files[0]; if (!file) return
  try {
    const [head, ...rows] = E.parseCSV(await file.text()), at = Object.fromEntries((head || []).map((h, i) => [h.toLowerCase(), i]))
    if (!HEAD.split(',').slice(1).every(c => c in at)) throw Error('This file isn’t a saved portfolio.')
    const trades = rows.map((r, i) => { const t = { date: E.isoDate(r[at.txn_date]), id: r[at.instrument], kind: r[at.asset_type], side: r[at.txn_type] === 'sell' ? 'sell' : 'buy', qty: +r[at.quantity], price: +r[at.price] }; if (!valid(t)) throw Error(`Row ${i + 2} in this file isn’t a valid trade.`); return t })
    if (!trades.length) throw Error('This file has no trades.')
    const bad = oversold(trades); if (bad) throw Error(`The sale of ${bad.id} on ${day(bad.date)} is for more than was held.`)
    if (replaceOk()) load(trades, {}, `Loaded ${trades.length} ${trades.length === 1 ? 'trade' : 'trades'}.`)
  } catch (x) { $('pMsg').textContent = x.message }
  e.target.value = ''
}
$('pClear').onclick = () => { if (P.trades.length && confirm('Delete all your trades from this browser? This can’t be undone.')) load([], {}, 'All trades deleted.') }

// ---------- pages ----------
const PAGES = ['stock', 'fund', 'portfolio', 'project']; let opened
function route(first) {
  const p = PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'stock'
  PAGES.forEach(x => { $('p-' + x).hidden = x !== p })
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))
  if (p !== opened) { if (first !== true) scrollTo(0, 0); if (p === 'portfolio') loadPrices() }
  opened = p; redraw.forEach((f, id) => { if ($(id)) f() })
}
addEventListener('hashchange', route); route(true)
