import * as E from './engine.js'

const $ = id => document.getElementById(id)
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const num = (n, d = 2) => n.toLocaleString('en-IN', { maximumFractionDigits: d })
const rs = n => (n < 0 ? '−₹' : '₹') + num(Math.abs(n), Math.abs(n) < 1000 ? 2 : 0)
const pc = (x, sign = true) => x == null || !Number.isFinite(x) ? '–' : (x < 0 ? '−' : sign && x > 0 ? '+' : '') + (Math.abs(x) * 100).toFixed(1) + '%'
const tick = n => n >= 1e7 ? num(n / 1e7) + ' cr' : n >= 1e5 ? num(n / 1e5) + ' lakh' : num(Math.round(n)) // short enough for a chart's edge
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
    const L = 64, R = 10, T = 26, PB = volume ? 250 : 262, VT = 280, VB = 350, n = dates.length - 1
    const all = lines.flatMap(l => l.values); let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * .08 || 1; lo -= pad; hi += pad
    const x = i => L + i / n * (W - L - R), y = v => PB - (v - lo) / (hi - lo) * (PB - T)
    const step = 10 ** Math.floor(Math.log10((hi - lo) / 4)), k = step * [1, 2, 5, 10].find(m => (hi - lo) / (step * m) <= 5)
    let g = ''
    for (let v = Math.ceil(lo / k) * k; v < hi; v += k) g += `<path d="M${L} ${y(v)}H${W - R}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${hi >= 1e5 ? tick(v + 0) : num(+v.toFixed(2) + 0)}</text>`
    const ticks = W < 560 ? 3 : 6
    for (let t = 0; t < ticks; t++) { const i = Math.round(n * t / (ticks - 1)); g += `<text x="${x(i)}" y="${H - 8}" text-anchor="${t ? t === ticks - 1 ? 'end' : 'middle' : 'start'}">${day(dates[i], { month: 'short', year: 'numeric' })}</text>` }
    if (volume) { const vm = Math.max(...volume), bw = Math.max(1, (W - L - R) / n * .6); g += volume.map((v, i) => `<rect x="${x(i) - bw / 2}" y="${VB - v / vm * (VB - VT)}" width="${bw}" height="${v / vm * (VB - VT)}" fill="var(--vol)"/>`).join('') }
    g += `<clipPath id="clip-${el.id}"><rect width="${W}" height="${H}"/></clipPath><g clip-path="url(#clip-${el.id})">`
    for (const l of lines) g += `<path d="M${l.values.map((v, i) => x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('L')}" fill="none" stroke="${l.color}" stroke-width="2.2" stroke-linejoin="round"/>`
    g += '</g>'
    el.reveal = t => { const c = $('clip-' + el.id); if (c) c.firstChild.setAttribute('width', t >= 1 ? W : x(t * n)) }
    for (const i of flags.keys()) { const cx = x(i), cy = Math.max(y(lines[0].values[i]) - 8, 14); g += `<path d="M${cx} ${cy - 12}l7 12h-14z" fill="var(--flag)" stroke="var(--ground)" stroke-width="2"/>` }
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(label)}" font-size="14" fill="var(--muted)">${g}<path class="x" stroke="var(--muted)" stroke-dasharray="3 3"/></svg><div class="tip"></div>`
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
const SAVED = ['120716', '122639', '118955', '118989'] // their prices also ship with the site, for when the service is slow
const PATIENCE = 3000
const shelf = () => caches.open('fund-prices') // each fund's last prices, kept in this browser
const unpack = (code, j, saved) => { const nav = E.navRows(j.data || []); if (nav.length < 2) throw Error('no prices'); return { code, name: j.meta.scheme_name, category: j.meta.scheme_category, nav, saved } }
async function savedPrices(code) {
  const kept = await shelf().then(c => c.match('/fund-prices/' + code)).then(r => r && r.json()).catch(() => null)
  if (kept) return { ...unpack(code, kept, true), fresh: kept.fetched === today() }
  if (!SAVED.includes(code)) throw Error('nothing saved')
  return unpack(code, await getJSON(`funds/${code}.json`), true)
}
async function livePrices(code) {
  // The date range matters: the service's saved copy of the plain address often lacks the header
  // that lets a web page read it, and the browser then blocks the prices.
  const j = await retry(() => getJSON(`${API}/${encodeURIComponent(code)}?startDate=1990-01-01&endDate=${today()}`)), f = unpack(code, j, false)
  const { scheme_name, scheme_category } = j.meta
  shelf().then(c => c.put('/fund-prices/' + code, new Response(JSON.stringify({ fetched: today(), meta: { scheme_name, scheme_category }, data: j.data })))).catch(() => {})
  return f
}
/** Today's prices if they come quickly, otherwise the last saved ones; waits for live prices when nothing is saved */
async function findPrices(code) {
  const kept = await savedPrices(code).catch(() => null)
  if (kept?.fresh) return { ...kept, saved: false }
  const live = livePrices(code); if (!kept) return live
  live.then(f => cache.set(code, Promise.resolve(f))).catch(() => {})
  return Promise.race([live.catch(() => kept), new Promise(r => setTimeout(r, PATIENCE, kept))])
}
function fund(id) {
  const code = String(id)
  if (!cache.has(code)) { const p = findPrices(code); p.catch(() => cache.delete(code)); cache.set(code, p) }
  return cache.get(code)
}
document.addEventListener('pointerdown', e => document.querySelectorAll('.results').forEach(l => { if (!l.parentNode.contains(e.target)) l.hidden = true }))
/** A search box that offers matching funds */
function fundSearch(host, label, onPick) {
  host.classList.add('find')
  host.innerHTML = `<label>${label}<input type="search" autocomplete="off" placeholder="For example, HDFC Flexi Cap"></label><div class="results" role="group" aria-label="Matching funds" hidden></div>`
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
}

// ---------- check a stock ----------
const RULES = {
  volume_spike: 'Heavy trading',
  price_shock: 'Sudden price move',
  delivery_anomaly: 'Mostly day-trading',
  gap: 'Price jump at opening',
  circuit_streak: 'Repeated price limit',
  pump: 'Possible pump',
  dump_after_pump: 'Fall after a possible pump',
}
// The engine's reasons match the Python project word for word; visitors get them without the statistics terms
const plainly = (t, market) => t.replace(/ \(z=[^)]*\)/, '').replace(/ \([+-]([\d.]+) sigma\)/, ', $1 times its normal daily move,').replace('the tracked market', market)
  .replace(' (speculative churn)', '').replace('Fell -', 'Fell ').replace(/, delivery down \d+ pts$/, ', with far fewer buyers keeping the shares').replace('straight up days', 'rising days in a row').replace(/^Delivery (\d+)% vs usual (\d+)% on ([\d.]+x) volume/, 'Buyers kept $1% of the shares, against the usual $2%, on $3 the usual volume').replace(/(\d)x /g, '$1 times ')
const ORDER = ['volume_spike', 'price_shock', 'delivery_anomaly', 'gap', 'circuit_streak', 'pump', 'dump_after_pump']
const SERIOUS = ['pump', 'dump_after_pump'], RECENT = 20
const PUMP = ['Sample Wind Power', '2025-06-16']
let demo, stockTurn = 0, brain, lastReport
/** The trained model, loaded once */
const model = () => brain ||= fetch('model.json').then(r => { if (!r.ok) throw Error(r.status); return r.json() }).catch(e => { brain = null; throw e })

async function showStock({ symbol, rows, splits, market, sample, quiet }) {
  const mine = ++stockTurn, found = splits || E.findSplits(rows)
  let hasMarket = true
  if (!market) {
    $('stockOut').innerHTML = '<p class="muted" role="status" style="margin-top:30px">Checking each day…</p>'
    try { let f = await fund(NIFTY); if (f.saved && f.nav.at(-1).date < rows.at(-1).date) f = await livePrices(String(NIFTY)); const { nav } = f; market = (a, b) => { const p = E.navOn(nav, a), q = E.navOn(nav, b); return p && q ? q.nav / p.nav - 1 : 0 } }
    catch { market = () => 0; hasMarket = false }
    if (mine !== stockTurn) return
  }
  render(true)
  function render(useSplits) {
    const adj = E.adjust(rows, useSplits ? found : [], market), alerts = E.evaluate(adj), n = rows.length
    lastReport = { symbol, adj, alerts, sample }
    const recent = alerts.filter(a => a.i >= n - RECENT), days = new Map()
    alerts.forEach(a => days.set(a.i, [...(days.get(a.i) || []), a]))
    const recentDays = new Set(recent.map(a => a.i)).size, serious = recent.some(a => SERIOUS.includes(a.rule)), older = alerts.some(a => SERIOUS.includes(a.rule))
    const kinds = [...new Set(recent.map(a => a.rule))]
    const title = serious ? 'Be careful: this looks like a pump pattern' : recent.length ? `${recentDays} unusual ${recentDays === 1 ? 'day' : 'days'} in the last ${RECENT} trading days` : `Nothing unusual in the last ${RECENT} trading days`
    const change = adj.at(-1).adjClose / adj[0].adjClose - 1
    const list = [...days].sort((a, b) => b[0] - a[0])
    $('stockOut').innerHTML = `
      <div style="margin-top:34px"><div class="head"><h2>${esc(symbol)}</h2><button type="button" class="main" id="toDesk">Open in the trading screen</button></div><p class="muted">${sample ? 'Made-up example company · ' : ''}${day(rows[0].date)} to ${day(rows.at(-1).date)}</p>
        <div class="report"><div class="verdict ${serious ? 'bad' : recent.length ? 'some' : ''}" role="status"><div><b>${kinds.length} of 7</b><p>warning signs in the last ${RECENT} trading days</p></div><div><h2>${title}</h2>${serious || !older ? '' : '<p>Earlier in this period it did show a pump pattern.</p>'}</div></div>
          <ul class="checks">${ORDER.map(k => { const a = recent.filter(a => a.rule === k).at(-1); return `<li><svg viewBox="0 0 24 24" width="26" role="img" aria-label="${a ? 'Warning' : 'Normal'}"><circle cx="12" cy="12" r="11" fill="${a ? '#c93a22' : '#d6d4de'}"/><path d="${a ? 'M12 6v7M12 16.6v.4' : 'M7 12.5l3.3 3.3L17 9'}" stroke="${a ? '#fff' : '#262038'}" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg><strong>${RULES[k]}</strong><span>${a ? `${esc(plainly(a.reason, sample ? 'the market' : 'the Nifty 50'))}` : 'Normal'}</span></li>` }).join('')}</ul></div>
        <div class="stats">${stat(rs(rows.at(-1).close), 'last closing price')}${stat(pc(change), 'price change in this period')}${stat(days.size, `unusual days out of ${n}`)}</div>
        ${found.length ? `<p class="note">${found.map(s => `${sample ? 'There was' : 'This looks like'} a share split or bonus on ${day(s.date)}: 1 old share became ${num(s.factor)}.`).join(' ')} ${useSplits ? 'Older prices are adjusted, so it isn’t mistaken for a crash.' : 'Older prices are not adjusted, so it looks like a crash.'} <button class="plain" id="splitBtn">${useSplits ? 'Show without the adjustment' : 'Adjust the prices'}</button></p>` : ''}
        ${hasMarket ? '' : '<p class="note">The market comparison couldn’t load, so some “sudden price move” days may be moves the whole market made.</p>'}
      </div>
      <div class="card"><div class="head"><h2>Price and trading volume</h2><div class="legend">${key('var(--c1)', 'Closing price')}<span><svg width="12" height="11"><path d="M6 0l6 11H0z" fill="var(--flag)"/></svg>Unusual day</span><span><svg width="10" height="10"><path d="M1 0h3v10H1zM6 4h3v6H6z" fill="var(--vol)"/></svg>Volume</span></div></div><div class="chart" id="stockChart"></div></div>
      <div class="card"><h2>${list.length ? 'Why each day was flagged' : 'No days were flagged'}</h2>
        ${list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>What stood out</th><th>Details</th><th class="n">Strength</th></tr></thead><tbody id="stockRows"></tbody></table></div><button id="more" style="margin-top:12px">Show all ${list.length} days</button>` : '<p class="muted" style="margin-top:6px">None of the seven rules found anything in this period.</p>'}
      </div>
      <div class="card"><h2>The rarest days, ranked by the AI</h2><div id="stockAi"><p class="muted" role="status">Loading the model…</p></div></div>
      ${sample ? '' : `<div class="card"><h2>What to check next</h2><p style="margin-top:6px">Look for company news on the flagged days. A big move with a clear announcement behind it is less worrying than one with no news.</p><p style="margin-top:10px"><a href="https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(symbol)}" target="_blank" rel="noopener">See ${esc(symbol)}’s announcements on NSE</a></p></div>`}`
    const fill = all => { const b = $('stockRows'); if (!b) return; const part = all ? list : list.slice(0, 8); b.innerHTML = part.map(([i, as]) => `<tr><td class="d" data-l="Date">${day(rows[i].date)}</td><td data-l="What stood out">${as.map(a => RULES[a.rule]).join('<br>')}</td><td class="why">${as.map(a => esc(plainly(a.reason, sample ? 'the market' : 'the Nifty 50'))).join('<br>')}</td><td class="n" data-l="Strength">${Math.max(...as.map(a => a.score))} / 100</td></tr>`).join(''); $('more').hidden = all || list.length <= 8 }
    model().then(m => {
      const box = $('stockAi'); if (mine !== stockTurn || !box) return
      const top = E.dayFeatures(adj).map((x, i) => x && { i, ...E.judge(m, x) }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 5)
      box.innerHTML = top.length ? `<p class="muted">Scored from 0 to 100 against 9,558 real trading days. The rules and the AI don’t always agree.</p><div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Main reasons</th><th>Seven rules</th><th class="n">AI score</th></tr></thead><tbody>${top.map(d => `<tr><td class="d" data-l="Date">${day(rows[d.i].date)}</td><td data-l="Main reasons">${d.why.map((p, k) => [p, k]).sort((a, b) => b[0] - a[0]).slice(0, 2).filter(([p]) => p > .05).map(([, k]) => WHY[k]).join('<br>')}</td><td data-l="Seven rules">${days.has(d.i) ? 'Flagged' : 'Not flagged'}</td><td class="n" data-l="AI score">${asScore(d)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">The AI needs at least 27 trading days to score a stock.</p>'
    }).catch(() => { if (mine === stockTurn && $('stockAi')) $('stockAi').innerHTML = '<p class="muted">The AI model couldn’t load. Refresh to try again.</p>' })
    fill(false); if ($('more')) $('more').onclick = () => fill(true)
    $('toDesk').onclick = () => {
      const s = B.stocks.find(s => s.name === symbol)
      showView('vMarket'); stopDesk()
      if (sample && s) { T.at = Math.max(60, rows.length - 1); pickStock(s) } else deskOwn({ symbol, adj, alerts })
      location.hash = 'home'
    }
    if ($('splitBtn')) $('splitBtn').onclick = () => { render(!useSplits); $('splitBtn').focus() }
    chart($('stockChart'), { dates: rows.map(r => r.date), lines: [{ values: adj.map(r => r.adjClose), color: 'var(--c1)', name: 'Price' }], volume: adj.map(r => r.adjVolume), flags: days,
      label: `Closing price and volume for ${symbol}, with ${days.size} unusual days marked. The table below lists them.`,
      tip: i => `Price ${rs(adj[i].adjClose)}<br>Volume ${compact(adj[i].adjVolume)}${Number.isNaN(rows[i].deliv) ? '' : `<br>Kept by buyers ${rows[i].deliv.toFixed(0)}%`}` + (days.get(i) || []).map(a => `<br>▲ ${RULES[a.rule]}`).join('') })
  }
  if (!quiet) $('stockOut').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
async function readStock(file) {
  $('fileErr').textContent = ''
  if (!file) return
  try {
    if (file.size > 5e6) throw Error('This file is too big to be one stock’s price file.')
    const s = E.parseNSE(await file.text()); pressTile(''); await showStock(s)
  } catch (e) { stockTurn++; $('stockOut').innerHTML = ''; $('fileErr').textContent = e.message }
}
function showSample(name, until = '9999', quiet = false) {
  const s = demo.stocks.find(s => s.name === name); if (!s) return
  pressTile(name); $('fileErr').textContent = ''
  const rows = demo.dates.map((date, i) => ({ date, open: s.open[i], high: s.high[i], low: s.low[i], close: s.close[i], volume: s.volume[i], deliv: s.deliv[i] })).filter(r => r.date <= until)
  const mk = new Map(demo.dates.map((d, i) => [d, demo.market[i]]))
  showStock({ symbol: name, rows, splits: s.splits, market: (_, d) => mk.get(d), sample: true, quiet })
}
$('pick').onclick = () => $('file').click()
$('file').onchange = e => { readStock(e.target.files[0]); e.target.value = '' }
const drop = $('drop')
drop.ondragover = e => { e.preventDefault(); drop.classList.add('over') }
drop.ondragleave = () => drop.classList.remove('over')
drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); readStock(e.dataTransfer.files[0]) }
fetch('data.json').then(r => { if (!r.ok) throw Error(r.status); return r.json() }).then(d => {
  demo = d
  setUpBoard()
  $('exSplit').onclick = () => showSample(d.stocks.find(s => s.splits.some(x => x.factor >= 2)).name)
  route()
}).catch(() => { $('examples').innerHTML = '<p class="muted">The made-up examples didn’t load. Refresh the page to try them.</p>' })

// ---------- check a fund ----------
let fundTurn = 0, fundShown = '', period = 12, sipAmount = 5000, sipMonths = 60
const COLORS = ['var(--c1)', 'var(--c2)', 'var(--c3)'], GREY = 'var(--c4)', MOST = COLORS.length
const shortName = n => n.replace(/ *-? *(direct|regular)( plan)?\b.*$/i, '').trim() || n
const howLong = m => { const y = Math.floor(m / 12), k = m % 12, t = [y && `${y} ${y === 1 ? 'year' : 'years'}`, k && `${k} ${k === 1 ? 'month' : 'months'}`].filter(Boolean); return t.join(' ') || 'This month' }
async function showFund(codes) {
  const mine = ++fundTurn, out = $('fundOut'), before = fundShown.split(',')[0]; fundShown = codes.join(',')
  if (before !== codes[0] || !out.children.length) out.innerHTML = '<p class="muted" role="status">Loading prices…</p>' // adding a fund keeps the page in place
  let funds, idx
  try { [funds, idx] = await Promise.all([Promise.all(codes.map(fund)), fund(NIFTY).catch(() => null)]) }
  catch { if (mine === fundTurn) { fundShown = ''; out.innerHTML = '<p class="error" role="alert">Couldn’t load those prices. Try again, or choose another fund.</p>' } return }
  if (mine !== fundTurn) return
  const f = funds[0], many = funds.length > 1, shorts = funds.map(x => shortName(x.name)), clash = new Set(shorts).size < shorts.length
  const all = funds.map((x, i) => ({ name: clash ? x.name : shorts[i], nav: x.nav, color: COLORS[i], stats: E.fundStats(x.nav) })), s = all[0].stats
  const base = idx && !codes.includes(String(NIFTY)) ? { name: 'Nifty 50 index fund', nav: idx.nav, color: GREY, stats: E.fundStats(idx.nav) } : null
  if (base) all.push(base)
  const rows = [['1 month', 'r1m'], ['6 months', 'r6m'], ['1 year', 'r1y'], ['3 years, per year', 'r3y'], ['5 years, per year', 'r5y'], ['Biggest fall from a high', 'maxFall'], ['Ups and downs in a year', 'volatility']]
  const swing = base && !many && Number.isFinite(s.volatility) ? s.volatility / base.stats.volatility : null
  const stale = funds.filter(x => !x.saved && (Date.now() - Date.parse(x.nav.at(-1).date)) / 864e5 > 30)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  out.innerHTML = `
    <div>${many ? `<h2>${all.slice(0, funds.length).map(x => esc(x.name)).join(' against ')}</h2>` : `<p class="muted">${esc(f.category || '')}</p><h2>${esc(f.name)}</h2>`}
      ${funds.some(x => x.saved) ? `<p class="note">Today’s prices are slow to arrive, so this uses saved prices from ${day(funds.filter(x => x.saved).map(x => x.nav.at(-1).date).sort()[0])}. Reload to try again.</p>` : ''}
      ${stale.map(x => `<p class="note">${esc(x.name)}: the last price is from ${day(x.nav.at(-1).date)}. It may have closed or merged.</p>`).join('')}
      ${many ? '' : `<div class="stats">${stat('₹' + num(s.nav, 4), `price of one unit, ${day(s.asOf)}`)}${stat(pc(s.r1y), 'last year')}${stat(pc(s.r5y), 'per year over 5 years')}${stat(pc(s.maxFall), 'biggest fall from a high')}</div>`}
      ${swing ? `<p style="margin-top:14px">Its price has moved up and down <strong>${swing < .8 ? 'less than' : swing > 1.2 ? 'more than' : 'about as much as'}</strong> the Nifty 50 over the last year.</p>` : ''}
    </div>
    <div class="card"><div class="head"><h2>Fund face-off: ₹10,000 in each</h2><div class="row">${still ? '' : '<button id="fRace" class="main">Play the race</button>'}<label>Period <select id="fSpan"><option value="12">1 year</option><option value="36">3 years</option><option value="60">5 years</option><option value="0">As far back as possible</option></select></label></div></div>
      <p class="muted" id="fWhen" style="margin-top:6px"></p><ul class="board" id="fBoard"></ul><div class="chart" id="fundChart"></div>
      ${many ? `<div class="picked">${codes.map((c, i) => `<button type="button" data-drop="${c}" aria-label="Remove ${esc(all[i].name)}">${esc(all[i].name)} <span aria-hidden="true">×</span></button>`).join('')}</div>` : ''}
      ${funds.length < MOST ? '<div style="max-width:560px;margin-top:20px" id="fundAdd"></div>' : `<p class="muted" style="margin-top:14px">You can compare up to ${MOST} funds. Remove one to add another.</p>`}</div>
    <div class="card"><h2>What if you invested every month?</h2><p class="muted">Drag the sliders to see what a monthly investment (SIP) in ${esc(all[0].name)} would be worth.</p>
      <div class="sliders"><label><span>Each month <b id="sAmtOut"></b></span><input id="sAmt" type="range" min="500" max="50000" step="500"></label><label><span>Started <b id="sLongOut"></b></span><input id="sLong" type="range" step="1"></label></div>
      <div class="stats" id="sOut"></div><div class="legend" style="margin-top:20px">${key('var(--c1)', 'Worth')}${key(GREY, 'Paid in')}</div><div class="chart" id="sipChart"></div></div>
    <div class="card"><h2>All figures</h2><div class="scroll" tabindex="0"><table><thead><tr><th></th>${all.map(x => `<th class="n" style="white-space:normal">${esc(x.name)}</th>`).join('')}</tr></thead><tbody>${rows.map(([l, k]) => `<tr><td>${l}</td>${all.map(x => `<td class="n">${pc(x.stats[k], k !== 'volatility')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="muted" style="margin-top:10px">“–” means the fund is too new for that period. The Nifty 50 figures are for UTI Nifty 50 Index Fund, Direct Growth. For plans that pay out income (IDCW), these returns leave out the payouts. Past returns don’t predict future ones.</p></div>`

  let lines, dates, racing = 0
  const board = t => { // values at a point in the race, 0 to 1
    const i = Math.round(t * (dates.length - 1)), top = Math.max(...lines.map(l => l.values[i]))
    lines.forEach((l, k) => { const li = $('fBoard').children[k]; li.querySelector('i').style.width = l.values[i] / top * 100 + '%'; li.querySelector('b').textContent = rs(Math.round(l.values[i])) })
    $('fWhen').textContent = `${day(dates[0])} to ${day(dates[i])}`
  }
  const span = () => {
    racing++; period = +$('fSpan').value
    const end = all.map(x => x.nav.at(-1).date).sort()[0], asked = period ? E.monthsBack(end, period) : '', from = [asked, ...all.map(x => x.nav[0].date)].sort().at(-1)
    let pts = f.nav.map(r => r.date).filter(d => d >= from && d <= end)
    if (pts.length > 700) { const skip = Math.ceil(pts.length / 700); pts = pts.filter((_, i) => i % skip === 0 || i === pts.length - 1) }
    if (pts.length < 2) { $('fundChart').innerHTML = ''; $('fBoard').innerHTML = ''; $('fWhen').textContent = 'These funds have no shared dates to compare.'; redraw.delete('fundChart'); dates = null; return }
    dates = pts; lines = all.map(x => { const start = E.navOn(x.nav, pts[0]).nav; return { name: x.name, color: x.color, values: pts.map(d => 1e4 * E.navOn(x.nav, d).nav / start) } })
    lines.sort((a, b) => b.values.at(-1) - a.values.at(-1))
    $('fBoard').innerHTML = lines.map(l => `<li><span>${esc(l.name)}</span><i style="background:${l.color}"></i><b></b></li>`).join(''); board(1)
    if (period && from > asked) $('fWhen').textContent += '. That’s as far back as the newest fund goes.'
    chart($('fundChart'), { dates, lines, fmt: rs, label: `Growth of ₹10,000: ${lines.map(l => `${l.name} ended at ${rs(Math.round(l.values.at(-1)))}`).join(', ')}` })
  }
  const race = () => {
    if (!dates) return
    const me = ++racing, el = $('fundChart'), t0 = performance.now(), len = 4500
    const step = now => { if (me !== racing || !el.isConnected) return; const t = Math.min(1, Math.max(0, (now - t0) / len)); el.reveal(t); board(t); if (t < 1) requestAnimationFrame(step) }
    requestAnimationFrame(step)
  }
  let reach = 0; while (reach < 240 && E.monthsBack(s.asOf, reach + 1) >= f.nav[0].date) reach++
  const calc = () => {
    sipAmount = +$('sAmt').value; sipMonths = +$('sLong').value
    const q = E.sip(f.nav, sipAmount, E.monthsBack(s.asOf, sipMonths)), gain = q.value - q.invested
    $('sAmtOut').textContent = rs(sipAmount); $('sLongOut').textContent = sipMonths ? howLong(sipMonths) + ' ago' : 'This month'
    $('sAmt').setAttribute('aria-valuetext', rs(sipAmount)); $('sLong').setAttribute('aria-valuetext', $('sLongOut').textContent)
    $('sOut').innerHTML = stat(rs(Math.round(q.value)), 'worth now') + stat(rs(q.invested), `paid in, over ${q.months} ${q.months === 1 ? 'payment' : 'payments'}`) + stat(rs(Math.round(Math.abs(gain))), gain < 0 ? 'loss' : 'profit') + (q.months > 12 ? stat(pc(q.rate), 'yearly return') : '')
    const p = q.points; $('sipChart').hidden = p.length < 3
    if (p.length > 2) chart($('sipChart'), { dates: p.map(x => x.date), lines: [{ name: 'Paid in', color: GREY, values: p.map(x => x.invested) }, { name: 'Worth', color: 'var(--c1)', values: p.map(x => x.value) }], fmt: v => rs(Math.round(v)), label: `Monthly investment: ${rs(q.invested)} paid in, worth ${rs(Math.round(q.value))} now` })
  }
  $('fSpan').value = period; $('sAmt').value = sipAmount; $('sLong').min = Math.min(6, reach); $('sLong').max = reach; $('sLong').value = Math.min(sipMonths, reach)
  $('fSpan').onchange = span; $('sAmt').oninput = calc; $('sLong').oninput = calc; if ($('fRace')) $('fRace').onclick = race
  out.querySelectorAll('[data-drop]').forEach(b => { b.onclick = () => { location.hash = 'fund/' + codes.filter(c => c !== b.dataset.drop).join(',') } })
  if ($('fundAdd')) fundSearch($('fundAdd'), 'Add a fund to compare', c => { if (!codes.includes(c)) location.hash = 'fund/' + [...codes, c].join(',') })
  span(); calc()
}
const goFund = code => { location.hash = 'fund/' + code }
fundSearch($('fundFind'), 'Fund name', goFund)
const POPULAR = [[NIFTY, 'UTI Nifty 50 Index'], [122639, 'Parag Parikh Flexi Cap'], [118955, 'HDFC Flexi Cap'], [118989, 'HDFC Mid Cap']]
$('fundChips').innerHTML = POPULAR.map(([c, n]) => `<button type="button" data-c="${c}">${n}</button>`).join('')
$('fundChips').onclick = e => { const c = e.target.dataset.c; if (c) goFund(c) }

// ---------- draw a stock ----------
const DAYS = 8, TOP = 0.8, FLOOR = -0.4, MOST_VOL = 8
const PRESETS = {
  'Pump building': { levels: [.01, 0, .01, .08, .16, .27, .39, .52], volumes: [1, 1, 1, 2.5, 3.5, 4, 4, 4], kept: 20 },
  'Pump and crash': { levels: [.07, .16, .27, .39, .52, .33, .17, .06], volumes: [2.5, 3.5, 4, 4, 4, 4.5, 3, 2], kept: 20 },
  'Big news': { levels: [0, .01, 0, .01, .01, .12, .13, .12], volumes: [1, 1, 1, 1, 1, 7, 2.5, 1.5], kept: 60, jump: true },
  'Quiet week': { levels: [0, .01, 0, .01, .02, .01, .02, .02], volumes: [1, 1, 1.5, 1, 1, .5, 1, 1], kept: 58 },
}
const peak = (days, f) => days.reduce((a, b) => f(b) > f(a) ? b : a)
const MEASURED = { // the most extreme of the eight days
  volume_spike: d => num(peak(d, x => x.volRatio).volRatio, 1) + '× usual',
  price_shock: d => num(peak(d, x => x.moves).moves, 1) + '× usual',
  delivery_anomaly: d => { const m = peak(d, x => x.usualDeliv - x.deliv); return `${num(m.deliv, 0)}% (usual ${num(m.usualDeliv, 0)}%)` },
  gap: d => pc(peak(d, x => Math.abs(x.gap)).gap),
  circuit_streak: d => { const n = peak(d, x => x.limitDays).limitDays; return n === 1 ? '1 day' : n ? '2 days' : 'None' },
  pump: d => pc(peak(d, x => x.ret5).ret5),
  dump_after_pump: d => pc(peak(d, x => -x.ret3).ret3),
}
const LIMITS = { volume_spike: '5× or z > 3', price_shock: '3×', delivery_anomaly: '2 SD below usual', gap: '5%', circuit_streak: '2 days running', pump: '+15% in 5 days', dump_after_pump: '−15% in 3 days' }
let D
function usePreset(name) {
  const p = PRESETS[name]
  D = { levels: [...p.levels], volumes: [...p.volumes], kept: p.kept, sigma: 0.016, atLimit: false, jump: !!p.jump }
  $('kept').value = D.kept; $('nerves').value = D.sigma; $('atLimit').checked = D.atLimit; $('jumped').checked = D.jump
  markPreset(name); updateDrawing()
}
const markPreset = name => [...$('presets').children].forEach(b => b.setAttribute('aria-pressed', b.textContent === name))
let place = () => {}
function buildDrawing() {
  const el = $('draw'), W = el.clientWidth; if (!W) return
  const H = W < 600 ? 300 : 380, volTop = H - 104, L = 6, step = (W - 46 - L) / DAYS, x = i => L + step * (i + .5), y = v => 34 + (TOP - v) / (TOP - FLOOR) * (volTop - 64), vh = v => v / MOST_VOL * 78, foot = H - 22
  let g = ''
  for (const v of [-.4, -.2, 0, .2, .4, .6, .8]) g += `<path d="M${L} ${y(v)}H${W - 44}" stroke="${v ? '#e6e5e9' : '#a4a2ab'}"/><text x="${W - 2}" y="${y(v) + 5}" text-anchor="end" fill="#5f5c66">${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v * 100))}%</text>`
  g += `<path d="M${L} ${foot - vh(1)}H${W - 44}" stroke="#84828c" stroke-dasharray="4 4"/><text x="${W - 2}" y="${foot - vh(1) + 5}" text-anchor="end" fill="#5f5c66">usual</text><path id="dLine" fill="none" stroke="#262038" stroke-width="3.5" stroke-linejoin="round"/>`
  for (let i = 0; i < DAYS; i++) g += `<rect data-bar="${i}" rx="4" x="${x(i) - step * .3}" width="${step * .6}"/><text data-vt="${i}" x="${x(i)}" text-anchor="middle" font-size="13"/><circle data-dot="${i}" cx="${x(i)}" r="${W < 600 ? 9 : 11}" stroke="#fff" stroke-width="2"/><text data-pt="${i}" x="${x(i)}" text-anchor="middle" font-weight="600"/><text x="${x(i)}" y="${H - 4}" text-anchor="middle" fill="#5f5c66" font-size="13">${i === DAYS - 1 ? 'Today' : W < 600 ? i - DAYS + 1 : `${DAYS - 1 - i}d ago`}</text>`
  const slider = (kind, i, label) => `tabindex="0" role="slider" class="hit" fill="transparent" data-kind="${kind}" data-i="${i}" aria-orientation="vertical" aria-label="${label}, ${i === DAYS - 1 ? 'today' : `${DAYS - 1 - i} trading ${DAYS - 1 - i === 1 ? 'day' : 'days'} ago`}"`
  for (let i = 0; i < DAYS; i++) g += `<circle ${slider('levels', i, 'Price')} aria-valuemin="-40" aria-valuemax="80" cx="${x(i)}" r="${Math.min(24, step / 2)}"/><rect ${slider('volumes', i, 'Volume')} aria-valuemin="0" aria-valuemax="${MOST_VOL}" x="${x(i) - step / 2}" y="${volTop}" width="${step}" height="${foot - volTop}"/>`
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" fill="#1b1828" font-size="14" role="group" aria-label="Eight days of price and volume you can change">${g}</svg>`
  const q = s => el.querySelector(s)
  place = (bad) => {
    q('#dLine').setAttribute('d', 'M' + D.levels.map((v, i) => `${x(i)} ${y(v)}`).join('L'))
    D.levels.forEach((v, i) => {
      const hot = bad.has(i), dot = q(`[data-dot="${i}"]`), t = q(`[data-pt="${i}"]`), hit = q(`[data-kind="levels"][data-i="${i}"]`), bar = q(`[data-bar="${i}"]`), h = Math.max(2, vh(D.volumes[i])), vt = q(`[data-vt="${i}"]`), vhit = q(`[data-kind="volumes"][data-i="${i}"]`)
      dot.setAttribute('cy', y(v)); dot.setAttribute('fill', hot ? '#d8361d' : '#262038'); hit.setAttribute('cy', y(v)); hit.setAttribute('aria-valuenow', Math.round(v * 100)); hit.setAttribute('aria-valuetext', `${pc(v)} against the start`)
      t.setAttribute('y', y(v) - 18); t.textContent = (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v * 100)) + '%'
      bar.setAttribute('y', foot - h); bar.setAttribute('height', h); bar.setAttribute('fill', hot ? '#ef8f7c' : '#b4b1c0'); vt.setAttribute('y', foot - h - 5); vt.textContent = num(D.volumes[i], 1) + '×'
      vhit.setAttribute('aria-valuenow', D.volumes[i]); vhit.setAttribute('aria-valuetext', `${num(D.volumes[i], 1)} times the usual volume`)
    })
  }
  const set = (kind, i, v) => { D[kind][i] = kind === 'levels' ? Math.round(Math.min(TOP, Math.max(FLOOR, v)) * 100) / 100 : Math.round(Math.min(MOST_VOL, Math.max(0, v)) * 2) / 2; markPreset(''); updateDrawing() }
  let held = null
  el.onpointerdown = e => { const t = e.target.closest('.hit'); if (!t || e.button) return; held = { kind: t.dataset.kind, i: +t.dataset.i, from: e.clientY, was: D[t.dataset.kind][+t.dataset.i] }; el.setPointerCapture(e.pointerId); t.focus({ preventScroll: true }) }
  el.onpointermove = e => { if (!held) return; const d = held.from - e.clientY; set(held.kind, held.i, held.was + (held.kind === 'levels' ? d / (volTop - 64) * (TOP - FLOOR) : d / 78 * MOST_VOL)) }
  el.onpointerup = el.onpointercancel = () => { held = null }
  el.onkeydown = e => { const t = e.target.closest('.hit'), s = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!t || !s) return; e.preventDefault(); const k = t.dataset.kind, i = +t.dataset.i; set(k, i, D[k][i] + s * (k === 'levels' ? .01 : .5)) }
}
function updateDrawing() {
  $('keptOut').textContent = D.kept + '%'
  const seen = [], alerts = E.evaluate(E.drawnStock(D), seen).filter(a => a.i >= E.DRAWN_FROM), last = new Map(alerts.map(a => [a.rule, a])), n = last.size, serious = alerts.some(a => SERIOUS.includes(a.rule))
  $('drawScore').className = 'score ' + (serious ? 'bad' : n ? 'some' : '')
  const text = [`${n} of 7`, last.has('dump_after_pump') ? 'A pump, then a crash. Late buyers lost money.' : serious ? 'This looks like a pump. Look for real news first.' : n ? 'Unusual. Check the company’s news for a reason.' : 'Nothing unusual here.']
  ;['b', 'strong'].forEach((t, k) => { const e = $('drawScore').querySelector(t); if (e.textContent !== text[k]) e.textContent = text[k] })
const mine = seen.slice(E.DRAWN_FROM)
  $('drawLights').innerHTML = ORDER.map(k => `<tr class="${last.has(k) ? 'on' : ''}"><td>${RULES[k]}<span class="sr">${last.has(k) ? ': warning' : ': normal'}</span></td><td>${MEASURED[k](mine)}</td><td>${LIMITS[k]}</td></tr>`).join('')
  place(new Set(alerts.map(a => a.i - E.DRAWN_FROM)))
}
$('presets').innerHTML = Object.keys(PRESETS).map(n => `<button type="button">${n}</button>`).join('')
$('presets').onclick = e => { if (e.target.closest('button')) usePreset(e.target.closest('button').textContent) }
$('kept').oninput = e => { D.kept = +e.target.value; markPreset(''); updateDrawing() }
$('nerves').onchange = e => { D.sigma = +e.target.value; markPreset(''); updateDrawing() }
$('atLimit').onchange = e => { D.atLimit = e.target.checked; markPreset(''); updateDrawing() }
$('jumped').onchange = e => { D.jump = e.target.checked; markPreset(''); updateDrawing() }
usePreset('Pump building')
redraw.set('draw', () => { buildDrawing(); updateDrawing() })

// ---------- why, how and results ----------
const STEPS = [
  ['Collect', 'Python', 'Downloads NSE’s daily prices, delivery figures and corporate actions, and fund values.', 'The raw files are kept unchanged, so any day can be processed again without downloading it again.', 'NSE file, as received', 'SYMBOL,SERIES,DATE,CLOSE,VOLUME,DELIV_PER\nSAMPLEWIND, EQ, 06-Jun-2025, 31.85, 412055, 15.2\nSAMPLEWIND, EQ, 06-Jun-2025, 31.85, 412055, 15.2\nSAMPLERAIL, EQ, 06-Jun-2025, 148.10, 98110, -'],
  ['Clean', 'PySpark', 'Reads both of NSE’s file formats, sets the types, and removes bad and duplicate rows.', 'Every later step gets one format. A second version in pandas must give the same table, and a test checks it.', 'Same rows, cleaned', 'symbol      trade_date  close   volume  delivery_pct\nSAMPLEWIND  2025-06-06   31.85  412055  15.2\nSAMPLERAIL  2025-06-06  148.10   98110  null\n\n1 duplicate removed, 1 missing value kept as null'],
  ['Store', 'PostgreSQL', 'Replaces the chosen dates in a single transaction.', 'If a run fails halfway, nothing changes. Running the same day twice never creates duplicates.', 'One transaction, simplified', "begin;\ndelete from raw.equity_daily\n where trade_date = '2025-06-06';\ncopy raw.equity_daily from stdin;\ncommit;"],
  ['Model', 'dbt', 'Adjusts past prices for splits and bonuses, then builds and tests the reporting tables.', 'Without this, a split looks like a crash and every later rule would give a false alarm.', 'A 5-for-1 split', 'trade_date   close   cum_factor  adj_close\n2025-02-28  537.80            5     107.56\n2025-03-03  108.05            1     108.05\n\nadj_close = close / cum_factor'],
  ['Detect', 'Python', 'Compares each stock with its own previous 20 trading days, using seven rules.', 'Each alert carries a score and a reason, so a person can judge it instead of trusting a black box.', 'An alert', null],
  ['Report', 'Power BI', 'Checks freshness and totals, sends alerts by Telegram or email if switched on, and feeds a six-page report.', 'Stops bad data from being trusted, and makes the results easy to explore.', 'Market overview, real NSE data', ''],
]
function showStep(k, focus) {
  const [, , what, why, cap, code] = STEPS[k]; [...$('steps').children].forEach((b, i) => { b.setAttribute('aria-selected', i === k); b.tabIndex = i === k ? 0 : -1; if (i === k && focus) b.focus() })
  let sample = code
  if (code === null) { const s = B?.stocks.find(s => s.name === PUMP[0]), a = s?.alerts.find(a => a.rule === 'pump'); sample = a ? `rule    ${a.rule}\nstock   ${s.name}\ndate    ${a.date}\nscore   ${a.score} of 100\nreason  ${a.reason.replace(', delivery', ',\n        delivery')}` : 'Loading…' }
  $('step').setAttribute('aria-labelledby', 'step' + k)
  $('step').innerHTML = `<div><h3>What happens</h3><p>${what}</p><h3 style="margin-top:20px">Why it matters</h3><p>${why}</p></div><figure>${sample ? `<pre tabindex="0">${esc(sample)}</pre>` : '<img src="img/market.webp" width="992" height="558" alt="Power BI market overview page">'}<figcaption>${cap}${sample && k !== 2 ? '. Made-up stock.' : ''}</figcaption></figure>`
}
$('steps').innerHTML = STEPS.map(([t, tool], k) => `<button type="button" role="tab" id="step${k}" aria-controls="step">${t}<span>${tool}</span></button>`).join('')
$('steps').onclick = e => { const b = e.target.closest('button'); if (b) showStep([...$('steps').children].indexOf(b)) }
$('steps').onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); showStep(([...$('steps').children].findIndex(b => b.tabIndex === 0) + d + STEPS.length) % STEPS.length, true) } }
const FOUND = { volume_spike: 293, price_shock: 267, delivery_anomaly: 108, gap: 68, circuit_streak: 17, pump: 3, dump_after_pump: 0 } // docs/PROJECT_GUIDE.md, section 8
$('ruleBars').innerHTML = ORDER.map(k => `<li><span>${RULES[k]}</span><i style="width:${FOUND[k] / 293 * 100}%"></i><b>${FOUND[k]}</b></li>`).join('')
function showWhy() {
  if (!B) return
  const s = B.stocks.find(s => s.name === 'Sample Bank B'), at = demo.dates.indexOf('2025-03-03'), v = s.adj.slice(at - 60, at + 40)
  chart($('whyChart'), { dates: v.map(r => r.date), lines: [{ name: 'Raw price', color: 'var(--c2)', values: v.map(r => r.close) }, { name: 'Adjusted price', color: 'var(--c1)', values: v.map(r => r.adjClose) }], fmt: rs, label: 'A made-up stock around a 5-for-1 split. The raw price falls from about 538 to 108 rupees in a day; the adjusted price stays level.' })
}

// ---------- demo account (mock: no password, nothing sent) ----------
const USER = 'india-market-demo-user'
let user = null
try { user = JSON.parse(localStorage.getItem(USER)) } catch { /* storage off */ }
const stored = () => user || { in: false, stars: [], done: [] }
const keepUser = () => { try { localStorage.setItem(USER, JSON.stringify(user)) } catch { /* works until the page closes */ } }
function showAccount() { const b = $('account'); b.textContent = stored().in ? 'Demo user · Sign out' : 'Sign in'; b.classList.toggle('in', stored().in) }
$('account').onclick = () => { if (stored().in) { user.in = false; keepUser(); showAccount(); if (T) paintDesk() } else $('signin').showModal() }
$('signin').onclose = () => { if ($('signin').returnValue !== 'in') return; $('signin').returnValue = ''; user = { ...stored(), in: true }; keepUser(); showAccount(); if (T) paintDesk() }
/** Runs a change for a signed-in user, or offers the demo account */
const asUser = f => { if (!stored().in) return $('signin').showModal(); f(); keepUser(); paintDesk() }
const flip = (list, x) => list.includes(x) ? list.filter(y => y !== x) : [...list, x]

// ---------- market screen ----------
const RARE = .98, WEEK = 5, WHY = ['Size of the price move', 'Trading volume', 'Fewer shares kept', 'Jump at the opening', 'Swing within the day', 'Move over five days', 'Volume over five days']
const DAY_MS = 1800 // a replayed day stays up long enough to read
let T = null, deskClock = 0
const signed = x => `<span class="${x < 0 ? 'down' : 'up'}">${pc(x)}</span>`
function setUpDesk() {
  for (const s of B.stocks) { s.short = s.name.replace('Sample ', ''); s.x = E.dayFeatures(s.adj); s.ai = s.x.map(() => null) }
  const end = demo.dates.indexOf('2025-06-12'), still = matchMedia('(prefers-reduced-motion: reduce)').matches
  T = { stock: B.stocks.find(s => s.name === PUMP[0]), at: still ? end : end - 8, pick: null, span: 60, mode: 'candles', avg: false, speed: 1, get pos() { return this.stock.own ? this.ownAt : this.at }, set pos(i) { if (this.stock.own) this.ownAt = i; else this.at = i } }
  $('wl').innerHTML = B.stocks.map((s, k) => `<div><button type="button" class="star" data-k="${k}">★</button><button type="button" class="s" data-k="${k}"><span>${esc(s.short)}</span><span class="chg"></span><small></small><span class="r"></span></button></div>`).join('')
  $('wl').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = B.stocks[b.dataset.k]; if (b.classList.contains('star')) return asUser(() => { user.stars = flip(user.stars, s.name) }); pickStock(s) }
  $('wlOwn').onclick = e => { if (e.target.closest('button')) pickStock(T.own) }
  $('wlAdd').onclick = () => $('wlFile').click()
  $('wlFile').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return
    $('wlMsg').textContent = 'Checking each day…'; lastReport = null; await readStock(f); $('wlMsg').textContent = $('fileErr').textContent
    if (lastReport && !lastReport.sample) deskOwn(lastReport)
  }
  $('tBar').onclick = e => { const d = e.target.closest('button')?.dataset; if (!d) return; if (d.span) T.span = +d.span; if (d.mode) T.mode = d.mode; if (d.avg) T.avg = !T.avg; T.pick = null; paintDesk() }
  $('tPlay').onclick = () => deskClock ? stopDesk() : playDesk()
  $('tSpeed').onclick = () => { T.speed = { 1: 2, 2: 4, 4: 1 }[T.speed]; $('tSpeed').textContent = T.speed + '×'; if (deskClock) playDesk(T.until) }
  $('tDay').oninput = e => { stopDesk(); T.pos = +e.target.value; T.pick = null; paintDesk() }
  $('feed').onclick = e => { const b = e.target.closest('button'); if (!b) return; const [k, i] = b.dataset.a.split('|'); if (b.classList.contains('ok')) return asUser(() => { user.done = flip(user.done, b.dataset.a) }); stopDesk(); pickStock(B.stocks[k] || T.own); T.pick = +i; paintDesk() }
  const el = $('tChart')
  el.onpointermove = e => { const i = T.where?.(e); if (i != null) readout(i); T.cross?.(i) }
  el.onpointerleave = () => { readout(T.pick ?? T.pos); T.cross?.(null) }
  el.onclick = e => { const i = T.where?.(e); if (i != null) { stopDesk(); T.pick = i; paintDesk() } }
  redraw.set('tChart', paintDesk); paintDesk(); paintTape()
  if (!still && !$('p-home').hidden) playDesk(end)
  model().then(m => { T.model = m; paintDesk() }).catch(() => { T.noModel = true; paintDesk() })
}
function stopDesk() { clearInterval(deskClock); deskClock = 0; $('tPlay').textContent = 'Play' }
function playDesk(until = lastDay()) {
  stopDesk(); if (T.pos >= until) { until = lastDay(); if (T.pos >= until) T.pos = firstDay() }
  T.until = until; T.pick = null; $('tPlay').textContent = 'Pause'
  deskClock = setInterval(() => { T.pos++; paintDesk(); if (T.pos >= until) stopDesk() }, DAY_MS / T.speed)
}
const lastDay = () => T.stock.adj.length - 1, firstDay = () => Math.min(60, Math.ceil(lastDay() / 2))
const pickStock = s => { if (!s) return; if (!!s.own !== !!T.stock.own) stopDesk(); T.stock = s; T.pick = null; paintDesk() }
/** Puts a visitor's own NSE file on the trading screen, on its last day */
function deskOwn({ symbol, adj, alerts }) {
  const x = E.dayFeatures(adj)
  T.own = { own: true, name: symbol, short: symbol, adj, alerts, x, ai: x.map(() => null) }; T.ownAt = adj.length - 1
  $('wlOwn').innerHTML = `<div><button type="button" class="s"><span>${esc(symbol)}</span><span class="chg"></span><small></small><span class="r"></span></button></div>`
  pickStock(T.own)
}
const judged = (s, i) => T.model && s.x[i] ? s.ai[i] ||= E.judge(T.model, s.x[i]) : null
const asScore = j => Math.floor(j.rank * 100)
function paintTape() { const row = B.stocks.map(s => { const r = s.adj; return `<span>${esc(s.short.toUpperCase())} ${num(r[T.at].adjClose)} ${signed(r[T.at].adjClose / r[T.at - 1].adjClose - 1)}</span>` }).join(''); $('tape').innerHTML = row + row }
function readout(i) {
  const r = T.stock.adj, d = r[i], f = d.adjClose / d.close
  $('tOhlc').textContent = `${day(d.date)}  O ${num(d.adjOpen)}  H ${num(d.high * f)}  L ${num(d.low * f)}  C ${num(d.adjClose)}  Vol ${compact(d.adjVolume)}`
}
function paintDesk() {
  if (!T || $('p-home').hidden || $('market').hidden) return
  $('tDay').min = firstDay(); $('tDay').max = lastDay()
  const s = T.stock, i = T.pick ?? T.pos, r = s.adj, chg = r[i].adjClose / r[i - 1].adjClose - 1, me = stored()
  $('tName2').textContent = s.name; $('tLast').textContent = rs(r[i].adjClose); $('tChg').innerHTML = signed(chg) + ' that day'; $('deskDate').textContent = day(T.stock.adj[T.pos].date); $('tDay').value = T.pos; $('tDay').setAttribute('aria-valuetext', day(T.stock.adj[T.pos].date))
  $('tNote').textContent = s.own ? 'Replay of past days from your file. Each step is one trading day.' : 'Replay, not live prices. These demo stocks are made up, and each step is one trading day.'
  readout(i)
  // the day in one plain sentence
  const today = s.alerts.filter(a => a.i === i).sort((a, b) => SERIOUS.includes(b.rule) - SERIOUS.includes(a.rule) || b.score - a.score)[0], last = s.alerts.filter(a => a.i < i && a.i > i - WEEK).at(-1)
  $('tSay').className = today ? 'warn' : ''
  $('tSay').innerHTML = today ? `<strong>${RULES[today.rule]}.</strong> ${esc(plainly(today.reason, s.own ? 'the Nifty 50' : 'the market'))}.` : last ? `No new warning on this day. The last one was ${RULES[last.rule].toLowerCase()}, on ${day(last.date)}.` : 'Nothing unusual on this day.'
  $('tBar').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.span ? +b.dataset.span === T.span : b.dataset.mode ? b.dataset.mode === T.mode : T.avg))
  B.stocks.forEach((w, k) => {
    const d = $('wl').children[k], b = d.querySelector('.s'), j = judged(w, T.at), on = me.in && me.stars.includes(w.name), star = d.querySelector('.star')
    b.setAttribute('aria-pressed', w === s); b.querySelector('small').textContent = num(w.adj[T.at].adjClose); b.querySelector('.chg').innerHTML = signed(w.adj[T.at].adjClose / w.adj[T.at - 1].adjClose - 1)
    b.querySelector('.r').innerHTML = j ? `<span class="${j.rank >= RARE ? 'hot' : ''}">AI ${asScore(j)}</span>` : ''
    star.setAttribute('aria-pressed', on); star.setAttribute('aria-label', `${on ? 'Unstar' : 'Star'} ${w.short}`)
  })
  if (T.own) {
    const b = $('wlOwn').querySelector('.s'), q = T.own.adj, z = T.ownAt, j = judged(T.own, z)
    b.setAttribute('aria-pressed', T.own === s); b.querySelector('small').textContent = num(q[z].adjClose); b.querySelector('.chg').innerHTML = signed(q[z].adjClose / q[z - 1].adjClose - 1)
    b.querySelector('.r').innerHTML = j ? `<span class="${j.rank >= RARE ? 'hot' : ''}">AI ${asScore(j)}</span>` : ''
  }
  // rules, over the last few days up to the chosen one
  const lit = new Map(s.alerts.filter(a => a.i <= i && a.i > i - WEEK).map(a => [a.rule, a]))
  $('tRules').innerHTML = ORDER.map(k => `<li class="${lit.has(k) ? 'on' : ''}">${RULES[k]}<span class="sr">${lit.has(k) ? ': warning' : ': normal'}</span></li>`).join('')
  $('ruleCount').textContent = `${lit.size} of 7, last ${WEEK} days`
  // AI
  const j = judged(s, i), v = j ? asScore(j) : 0, hot = j && j.rank >= RARE, turn = Math.PI * (1 - v / 100), P = (a, q) => `${(105 + q * Math.cos(a)).toFixed(1)} ${(100 - q * Math.sin(a)).toFixed(1)}`
  $('aiDay').textContent = day(r[i].date)
  $('gauge').innerHTML = `<svg viewBox="0 0 210 112" role="img" aria-label="${j ? `AI score ${v} of 100` : 'No score yet'}"><path d="M${P(Math.PI, 86)}A86 86 0 0 1 ${P(0, 86)}" fill="none" stroke="#28223b" stroke-width="16"/>${v ? `<path d="M${P(Math.PI, 86)}A86 86 0 0 1 ${P(turn, 86)}" fill="none" stroke="${hot ? '#ff9142' : '#dcd9ee'}" stroke-width="16"/>` : ''}<path d="M${P(Math.PI * .02, 74)}L${P(Math.PI * .02, 98)}" stroke="#fff" stroke-width="2"/><text x="105" y="94" text-anchor="middle" fill="#fff" font-size="50" font-weight="700">${j ? v : '–'}</text></svg>`
  $('aiText').innerHTML = !j ? (T.noModel ? 'The AI model couldn’t load. Refresh to try again.' : 'Loading the model…') : hot ? '<strong>Very rare.</strong> Rarer than ' + (j.rank * 100).toFixed(1) + '% of the days it learned from.' : `Rarer than ${v}% of the days it learned from. It marks a day from 98.`
  $('aiWhy').innerHTML = j ? j.why.map((p, k) => [p, k]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([p, k]) => `<div>${WHY[k]}<i style="--p:${Math.round(p * 100)}%" title="${Math.round(p * 100)}% of the score"></i></div>`).join('') : ''
  // alerts so far, newest first
  const from = s.own ? [[s, s.short]] : B.stocks.map((w, k) => [w, k])
  const all = from.flatMap(([w, k]) => w.alerts.filter(a => a.i <= T.pos).map(a => ({ ...a, who: w.short, id: `${k}|${a.i}|${a.rule}` }))).sort((a, b) => b.i - a.i || b.score - a.score), list = all.slice(0, 4)
  $('feedCount').textContent = me.in ? `${me.done.length} reviewed` : `${all.length} so far`
  const html = list.map(a => { const done = me.in && me.done.includes(a.id); return `<li class="${done ? 'done' : ''}"><button type="button" class="a" data-a="${esc(a.id)}">${esc(a.who)}: ${RULES[a.rule].toLowerCase()}<small>${day(a.date)} · strength ${a.score}</small></button><button type="button" class="ok" data-a="${esc(a.id)}" aria-label="${done ? 'Reviewed' : 'Mark reviewed'}: ${esc(a.who)}, ${RULES[a.rule].toLowerCase()}">${done ? 'Reviewed' : 'Review'}</button></li>` }).join('')
  if (!list.length) $('feedCount').textContent = 'None yet'
  if (T.feed !== html) { T.feed = html; $('feed').innerHTML = html }
  drawDesk()
}
function drawDesk() {
  const el = $('tChart'), W = el.clientWidth; if (!W) return
  const small = W < 600, H = small ? 350 : 560, R = small ? 52 : 62, first = Math.max(0, T.pos - (small ? Math.min(T.span, 60) : T.span) + 1), n = T.pos - first + 1, r = T.stock.adj, d = r.slice(first, T.pos + 1)
  const room = Math.max(2, n * .06), step = (W - R) / (n + room), x = i => (i - first + .5) * step, pB = H - (small ? 112 : 142), vB = H - 50, vH = small ? 48 : 74, hiOf = q => q.high * q.adjClose / q.close, loOf = q => q.low * q.adjClose / q.close
  const lo = Math.min(...d.map(loOf)), hi = Math.max(...d.map(hiOf)), pad = (hi - lo) * .09, y = p => 12 + (hi + pad - p) / (hi - lo + 2 * pad) * (pB - 20), vm = Math.max(...d.map(q => q.adjVolume)), cw = Math.max(1.5, step * .64), up = '#b9adff', dn = '#ff9142'
  let g = ''; const raw = (hi - lo) / 5, mag = 10 ** Math.floor(Math.log10(raw)), k = [1, 2, 2.5, 5, 10].find(m => m * mag >= raw) * mag
  for (let p = Math.ceil((lo - pad) / k) * k; p < hi + pad; p += k) g += `<path d="M0 ${y(p)}H${W - R}" stroke="#2d2744"/><text x="${W - R + 8}" y="${y(p) + 5}" fill="#b5b2c2">${num(+p.toFixed(2))}</text>`
  const every = Math.ceil(n / (small ? 3 : 6)); for (let i = first + Math.floor(every / 2); i <= T.pos; i += every) g += `<path d="M${x(i)} 0V${vB}" stroke="#262039"/><text x="${x(i)}" y="${H - 4}" text-anchor="middle" fill="#b5b2c2">${day(r[i].date).replace(/ \d{4}$/, '')}</text>`
  d.forEach((q, z) => { const c = q.adjClose >= q.adjOpen ? up : dn, i = first + z, X = x(i); g += `<rect x="${X - cw / 2}" y="${vB - q.adjVolume / vm * vH}" width="${cw}" height="${q.adjVolume / vm * vH}" fill="${c}" opacity=".45"/>`; if (T.mode === 'candles') g += `<path d="M${X} ${y(hiOf(q))}V${y(loOf(q))}" stroke="${c}" stroke-width="1.4"/><rect x="${X - cw / 2}" y="${y(Math.max(q.adjOpen, q.adjClose))}" width="${cw}" height="${Math.max(1.5, Math.abs(y(q.adjOpen) - y(q.adjClose)))}" fill="${c}"/>`
    const j = judged(T.stock, i); if (j) g += `<rect x="${X - step / 2}" y="${vB + 7}" width="${step + .4}" height="13" fill="${j.rank >= RARE ? dn : '#dcd9ee'}" opacity="${j.rank >= RARE ? 1 : (.06 + j.rank ** 4 * .8).toFixed(2)}"/>` })
  if (T.mode === 'line') g += `<path d="M${d.map((q, z) => `${x(first + z).toFixed(1)} ${y(q.adjClose).toFixed(1)}`).join('L')}V${pB}H${x(first)}Z" fill="#b9adff1c"/><path d="M${d.map((q, z) => `${x(first + z).toFixed(1)} ${y(q.adjClose).toFixed(1)}`).join('L')}" fill="none" stroke="${up}" stroke-width="2.4" stroke-linejoin="round"/>`
  if (T.avg) g += `<path d="M${d.map((_, z) => { const i = first + z, w = r.slice(Math.max(0, i - 19), i + 1); return `${x(i).toFixed(1)} ${y(w.reduce((a, q) => a + q.adjClose, 0) / w.length).toFixed(1)}` }).join('L')}" fill="none" stroke="#ffc93c" stroke-width="2"/>`
  for (const i of new Set(T.stock.alerts.filter(a => a.i >= first && a.i <= T.pos).map(a => a.i))) { const Y = y(hiOf(r[i])) - 8; g += `<path d="M${x(i)} ${Y}l-6 -10h12z" fill="${dn}" stroke="#1a1627" stroke-width="1.5"/>` }
  const now = r[T.pos], c = now.adjClose >= now.adjOpen ? up : dn; g += `<path d="M0 ${y(now.adjClose)}H${W - R}" stroke="${c}" stroke-dasharray="3 4"/><rect x="${W - R + 2}" y="${y(now.adjClose) - 12}" width="${R - 2}" height="24" rx="4" fill="${c}"/><text x="${W - R + 8}" y="${y(now.adjClose) + 5}" fill="#15102b" font-weight="700">${num(now.adjClose, now.adjClose < 1000 ? 2 : 0)}</text><text x="${W - R + 8}" y="${vB + 18}" fill="#b5b2c2">AI</text><text x="${W - R + 8}" y="${vB - 8}" fill="#b5b2c2">Vol</text>`
  if (T.pick != null && T.pick >= first) g += `<rect x="${x(T.pick) - step / 2}" y="0" width="${step}" height="${vB + 20}" fill="#fff" opacity=".16"/>`
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" font-size="13.5" role="img" aria-label="${esc(T.stock.name)}, ${n} trading days to ${day(now.date)}, last price ${rs(now.adjClose)}">${g}<path id="cross" stroke="#fff" stroke-opacity=".5" stroke-dasharray="4 4"/></svg>`
  T.where = e => { const i = first + Math.floor((e.clientX - el.getBoundingClientRect().left) / step); return i >= first && i <= T.pos ? i : null }
  T.cross = i => $('cross')?.setAttribute('d', i == null ? 'M0 0' : `M${x(i)} 0V${vB + 20}M0 ${y(r[i].adjClose)}H${W - R}`)
}
function showView(id) { const m = id === 'vMarket'; ['vMarket', 'vDraw'].forEach(v => { $(v).setAttribute('aria-selected', v === id); $(v).tabIndex = v === id ? 0 : -1 }); $('market').hidden = !m; $('drawing').hidden = m; if (m) paintDesk(); else { stopDesk(); buildDrawing(); updateDrawing() } }
$('vMarket').onclick = () => showView('vMarket'); $('vDraw').onclick = () => showView('vDraw')
document.querySelector('.views').onkeydown = e => { if (/^Arrow(Left|Right)$/.test(e.key)) { const id = $('market').hidden ? 'vMarket' : 'vDraw'; showView(id); $(id).focus() } }
showAccount()

// ---------- market board ----------
const LOOK = 3 // a tile stays marked for this many trading days
let B = null, boardClock = 0, boardSeen = false
const pressTile = name => document.querySelectorAll('#tiles button').forEach(b => b.setAttribute('aria-pressed', b.dataset.n === name))
function stopBoard() { clearInterval(boardClock); boardClock = 0; $('bPlay').textContent = 'Play' }
function playBoard(until = demo.dates.length - 1) {
  stopBoard(); if (B.at >= until) B.at = 40; $('bPlay').textContent = 'Pause'
  boardClock = setInterval(() => { B.at++; paintBoard(); if (B.at >= until) stopBoard() }, 900)
}
function setUpBoard() {
  const mk = new Map(demo.dates.map((d, i) => [d, demo.market[i]]))
  B = { at: demo.dates.indexOf(PUMP[1]), stocks: demo.stocks.map(s => { const adj = E.adjust(demo.dates.map((date, i) => ({ date, open: s.open[i], high: s.high[i], low: s.low[i], close: s.close[i], volume: s.volume[i], deliv: s.deliv[i] })), s.splits, (_, d) => mk.get(d)); return { name: s.name, adj, alerts: E.evaluate(adj) } }) }
  B.stocks.splice(2, 0, ...B.stocks.splice(B.stocks.findIndex(s => s.name === PUMP[0]), 1)) // near the top, so phones show it too
  $('bDay').min = 40; $('bDay').max = demo.dates.length - 1
  $('tiles').innerHTML = B.stocks.map(s => `<button type="button" data-n="${esc(s.name)}" aria-pressed="false"><span>${esc(s.name.replace('Sample ', ''))}</span><b></b><svg viewBox="0 0 120 40" preserveAspectRatio="none" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><i></i></button>`).join('')
  $('tiles').onclick = e => { const b = e.target.closest('button'); if (b) { stopBoard(); showSample(b.dataset.n, demo.dates[B.at]) } }
  $('bPlay').onclick = () => boardClock ? stopBoard() : playBoard()
  $('bDay').oninput = e => { stopBoard(); B.at = +e.target.value; paintBoard() }
  paintBoard(); showStep(0); setUpDesk()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  new IntersectionObserver((seen, me) => { // the first time it's on screen, play the weeks up to the crash
    if (!seen.some(x => x.isIntersecting)) return
    me.disconnect(); if (boardSeen) return
    boardSeen = true; const end = demo.dates.indexOf(PUMP[1]); B.at = end - 10; paintBoard(); playBoard(end)
  }, { threshold: .35 }).observe($('tiles'))
}
function paintBoard() {
  let marked = 0
  B.stocks.forEach((s, k) => {
    const b = $('tiles').children[k], rules = [...new Set(s.alerts.filter(a => a.i <= B.at && a.i > B.at - LOOK).map(a => a.rule))], v = s.adj.slice(B.at - 29, B.at + 1).map(r => r.adjClose), lo = Math.min(...v), hi = Math.max(...v)
    if (rules.length) marked++
    b.className = rules.some(r => SERIOUS.includes(r)) ? 'alarm' : rules.length ? 'warn' : ''
    b.querySelector('b').textContent = pc(v.at(-1) / v.at(-2) - 1); b.querySelector('i').textContent = rules.length ? RULES[rules.find(r => r === 'dump_after_pump') || rules.find(r => r === 'pump') || rules[0]] : 'Normal'
    b.querySelector('path').setAttribute('d', 'M' + v.map((p, i) => `${(i / 29 * 120).toFixed(1)} ${(38 - (p - lo) / (hi - lo || 1) * 36).toFixed(1)}`).join('L'))
  })
  $('bDay').value = B.at; $('bDay').setAttribute('aria-valuetext', day(demo.dates[B.at]))
  $('boardDay').textContent = `${day(demo.dates[B.at])}: ${marked ? `${marked} ${marked === 1 ? 'needs' : 'need'} a look` : 'all normal'}`
}

// ---------- stock replay ----------
// Made-up stocks, stopped after a rise: some with warning signs, some without
const ROUNDS = [['Sample Rail Finance', '2024-12-30'], ['Sample Wind Power', '2025-06-09'], ['Sample Bank C', '2024-12-17'], ['Sample Software B', '2025-04-16'], ['Sample Rail Finance', '2025-05-12']]
const BACK = 45, AHEAD = 15
let G = null, round = 0, agreed = 0, clock = 0
function stopReplay() { clearInterval(clock); clock = 0; $('rPlay').textContent = 'Play' }
function startReplay() { if (demo && !G) newRound() }
function newRound() {
  const [name, date] = ROUNDS[round], s = demo.stocks.find(x => x.name === name), mk = new Map(demo.dates.map((d, i) => [d, demo.market[i]]))
  const rows = demo.dates.map((d, i) => ({ date: d, open: s.open[i], high: s.high[i], low: s.low[i], close: s.close[i], volume: s.volume[i], deliv: s.deliv[i] }))
  const adj = E.adjust(rows, s.splits, (_, d) => mk.get(d)), stop = demo.dates.indexOf(date)
  G = { name, adj, alerts: E.evaluate(adj), stop, first: stop - BACK, at: stop - BACK + 10, choice: null }
  $('rDay').min = G.at; $('rDay').max = stop
  $('rCount').textContent = `Stock ${round + 1} of ${ROUNDS.length}`
  $('rLights').innerHTML = ORDER.map(k => `<li>${RULES[k]}</li>`).join('')
  $('rAsk').innerHTML = '<p class="muted">Watch the checks light up as warning signs appear.</p>'
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { G.at = stop; stopReplay(); paint() } else { paint(); play() }
}
const signs = i => new Set(G.alerts.filter(a => a.i <= i && a.i > i - RECENT).map(a => a.rule))
function play() {
  stopReplay(); $('rPlay').textContent = 'Pause'
  clock = setInterval(() => { if (G.at >= +$('rDay').max) return stopReplay(); G.at++; paint(); if (G.at >= +$('rDay').max) stopReplay() }, 300)
}
function paint() {
  $('rDay').value = G.at; $('rDay').setAttribute('aria-valuetext', day(G.adj[G.at].date))
  const on = signs(Math.min(G.at, G.stop)); [...$('rLights').children].forEach((li, k) => { li.className = on.has(ORDER[k]) ? 'on' : ''; li.setAttribute('aria-label', `${RULES[ORDER[k]]}: ${on.has(ORDER[k]) ? 'warning' : 'normal'}`) })
  const draw = () => {
    const el = $('rChart'), W = el.clientWidth; if (!W || !G) return
    const H = W < 600 ? 250 : 360, last = G.choice ? G.stop + AHEAD : G.stop, v = G.adj.slice(G.first, last + 1).map(r => r.adjClose), lo = Math.min(...v), hi = Math.max(...v)
    const x = i => 8 + (i - G.first) / (BACK + AHEAD) * (W - 20), y = p => H - 40 - (p - lo) / (hi - lo || 1) * (H - 92)
    const path = (a, b) => 'M' + G.adj.slice(a, b + 1).map((r, k) => x(a + k).toFixed(1) + ' ' + y(r.adjClose).toFixed(1)).join('L'), upto = Math.min(G.at, G.stop), p = G.adj[G.at].adjClose
    const change = p / G.adj[G.at > G.stop ? G.stop : G.first].adjClose - 1, right = x(G.at) > W * .62
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Price up to ${day(G.adj[G.at].date)}: ${pc(change)} since ${G.at > G.stop ? 'you decided' : 'the chart began'}" fill="#fff" font-size="15"><rect x="${x(G.stop)}" y="10" width="${W - x(G.stop)}" height="${H - 36}" fill="#332b4c"/>${G.choice ? '' : `<text x="${(x(G.stop) + W) / 2}" y="${H / 2 + 12}" text-anchor="middle" font-size="46" font-weight="700" fill="#827c97">?</text>`}
      <path d="${path(G.first, upto)}" fill="none" stroke="#e7e3ff" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>${G.at > G.stop ? `<path d="${path(G.stop, G.at)}" fill="none" stroke="${G.adj[G.at].adjClose < G.adj[G.stop].adjClose ? '#ff6f59' : '#fff'}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
      <circle cx="${x(G.at)}" cy="${y(p)}" r="8" fill="#fff"/><text x="${right ? x(G.at) + 8 : x(G.at) - 8}" y="30" text-anchor="${right ? 'end' : 'start'}" font-weight="700" font-size="20">${pc(change)}</text><text x="8" y="${H - 8}">${day(G.adj[G.at].date)}</text><text x="${W - 4}" y="${H - 8}" text-anchor="end">Next ${AHEAD} trading days</text></svg>`
  }
  redraw.set('rChart', draw); draw()
  if (G.at === G.stop && !G.choice && !$('rTrust')) {
    $('rAsk').innerHTML = '<h2>It has stopped here. What do you think?</h2><div class="row"><button id="rTrust">I trust it</button><button id="rDoubt" class="main">Looks suspicious</button></div>'
    $('rTrust').onclick = () => choose('trust'); $('rDoubt').onclick = () => choose('doubt')
  }
}
function choose(c) {
  const seen = signs(G.stop), n = seen.size, same = (n > 0) === (c === 'doubt'), next = G.adj[G.stop + AHEAD].adjClose / G.adj[G.stop].adjClose - 1
  G.choice = c; if (same) agreed++
  const did = Math.abs(next) < .03 ? `barely moved (${pc(next)})` : next < 0 ? `fell ${pc(-next, false)}` : `rose another ${pc(next, false)}`
  const lesson = n && next < -.03 ? 'The warning signs were there before the fall.' : n ? 'Warning signs don’t always mean a fall. They’re a reason to look closer.' : next < -.03 ? 'No check caught this one. A clean result isn’t a promise.' : 'A rise isn’t suspicious by itself. Nothing unusual came with this one.'
  const final = round === ROUNDS.length - 1
  $('rAsk').innerHTML = `<h2>${same ? 'The checks agree with you.' : 'The checks saw it differently.'}</h2><p>${n ? `${n} of 7 warning ${n === 1 ? 'sign' : 'signs'}: ${[...seen].map(k => RULES[k].toLowerCase()).join(', ')}.` : 'None of the seven checks found a warning sign.'} Over the next ${AHEAD} trading days it ${did}. ${lesson}</p>${final ? `<p><strong>You agreed with the checks on ${agreed} of ${ROUNDS.length} stocks.</strong></p>` : ''}<div class="row" style="margin-top:16px">${final ? '<button id="rNext" class="main">Play again</button><a class="btn" href="#stock">Check a real stock</a>' : '<button id="rNext" class="main">Next stock</button>'}</div>`
  $('rNext').onclick = () => { round = final ? 0 : round + 1; if (final) agreed = 0; newRound(); $('rPlay').focus({ preventScroll: true }) }
  $('rNext').focus({ preventScroll: true })
  $('rDay').max = G.stop + AHEAD
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { G.at = G.stop + AHEAD; paint() } else play()
}
$('rPlay').onclick = () => { if (clock) return stopReplay(); if (G.at >= +$('rDay').max) G.at = +$('rDay').min; paint(); play() }
$('rDay').oninput = e => { stopReplay(); G.at = +e.target.value; paint() }

// ---------- my portfolio ----------
const STORE = 'india-market-check-portfolio'
let P = { trades: [], prices: {}, names: {} }, live = {}, portTurn = 0, example = false
const valid = t => t && ['equity', 'mutual_fund'].includes(t.kind) && ['buy', 'sell'].includes(t.side) && typeof t.id === 'string' && t.id && t.qty > 0 && t.price > 0 && E.isoDate(t.date)
try { const s = JSON.parse(localStorage.getItem(STORE)); if (s?.trades?.every(valid)) P = { trades: s.trades, prices: s.prices || {}, names: s.names || {} } } catch { /* storage is off or damaged: start empty */ }
const save = () => { if (example) return; try { localStorage.setItem(STORE, JSON.stringify(P)) } catch { $('pMsg').textContent = 'This browser won’t store your trades. Use “Save to a file” before you leave.' } }
function showExample() {
  const t = (date, id, kind, side, qty, price) => ({ date, id, kind, side, qty, price })
  example = true
  P = { names: {}, prices: { 'EXAMPLE BANK': { price: 790, date: today() }, 'EXAMPLE FOODS': { price: 415, date: today() } }, trades: [t('2024-06-10', 'EXAMPLE BANK', 'equity', 'buy', 40, 610), t('2024-09-02', 'EXAMPLE FOODS', 'equity', 'buy', 50, 445), t('2025-02-03', 'EXAMPLE FOODS', 'equity', 'sell', 20, 470), t('2024-06-05', '122639', 'mutual_fund', 'buy', 125, 80), t('2025-06-05', '122639', 'mutual_fund', 'buy', 110, 90)] }
}
if (!P.trades.length) showExample()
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
  const rate = h.priced ? E.portfolioXirr(P.trades, h.value, today()) : null, start = P.trades.map(t => t.date).sort()[0], young = (Date.parse(today()) - Date.parse(start)) / 864e5 < 365
  const top = h.priced && h.list.length > 1 ? h.list.reduce((a, b) => b.weight > a.weight ? b : a) : null
  const wait = h.list.filter(x => x.price == null)
  out.innerHTML = `
    <div>${example ? '<p class="note" style="margin:0 0 26px"><strong>This is an example.</strong> Add your first trade below and it disappears. The two stocks are made up; the fund’s price is real.</p>' : ''}<h2>${example ? 'Example portfolio' : 'Your portfolio'}</h2>
      <div class="stats">${stat(rs(h.invested), 'invested in what you hold')}${stat(h.priced ? rs(h.value) : '–', 'worth now')}${stat(h.priced ? rs(h.value - h.invested) : '–', h.priced && h.invested ? `${h.value < h.invested ? 'loss' : 'profit'} (${pc((h.value - h.invested) / h.invested)})` : 'profit')}${stat(pc(rate), 'yearly return')}</div>
      ${wait.length ? `<p class="note">${loading ? 'Loading fund prices…' : `Enter today’s price for ${wait.map(x => esc(label(x.id))).join(', ')} to see your totals.`}</p>` : ''}
      ${rate != null && young ? '<p class="note">You’ve been investing for less than a year, so the yearly return can look extreme. Trust the profit figure more.</p>' : ''}
      ${top && top.weight > .4 ? `<p class="note">${pc(top.weight, false)} of your money is in ${esc(label(top.id))}. If it falls, your whole portfolio feels it.</p>` : ''}
    </div>
    ${h.list.length ? `<div class="card"><h2>What you hold</h2><div class="scroll"><table class="stack"><thead><tr><th>Holding</th><th class="n">Quantity</th><th class="n">Average cost</th><th class="n">Price now</th><th class="n">Worth</th><th class="n">Profit</th><th style="min-width:110px">Share of total</th></tr></thead><tbody>${h.list.map(x => `<tr><td data-l="Holding">${esc(label(x.id))}</td><td class="n" data-l="Quantity">${num(x.qty, 3)}</td><td class="n" data-l="Average cost">${rs(x.avg)}</td><td class="n" data-l="Price now">${x.kind === 'equity' ? `<input type="number" inputmode="decimal" min="0.0001" step="any" style="width:115px" data-p="${esc(x.id)}" value="${x.price ?? ''}" aria-label="Price now for ${esc(label(x.id))}">` : x.price == null ? '–' : rs(x.price)}</td><td class="n" data-l="Worth">${x.value == null ? '–' : rs(x.value)}</td><td class="n" data-l="Profit">${x.gain == null ? '–' : `${rs(x.gain)}<br><span class="muted">${pc(x.gain / x.invested)}</span>`}</td><td data-l="Share of total">${x.weight == null ? '–' : `<span>${pc(x.weight, false)}<span class="bar" style="width:${(x.weight * 100).toFixed(1)}%;min-width:4px"></span></span>`}</td></tr>`).join('')}</tbody></table></div><p class="muted" style="margin-top:10px">Fund prices update by themselves. Type stock prices in yourself.</p></div>` : ''}
    ${example ? '' : `<div class="card"><h2>Your trades</h2><div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Trade</th><th class="n">Quantity</th><th class="n">Price</th><th></th></tr></thead><tbody>${P.trades.map((t, i) => [t, i]).sort((a, b) => a[0].date < b[0].date ? 1 : -1).map(([t, i]) => `<tr><td class="d" data-l="Date">${day(t.date)}</td><td data-l="${t.side === 'sell' ? 'Sold' : 'Bought'}"><span>${t.side === 'sell' ? 'Sold' : 'Bought'} ${esc(label(t.id))}</span></td><td class="n" data-l="Quantity">${num(t.qty, 3)}</td><td class="n" data-l="Price">${rs(t.price)}</td><td class="n" data-l=""><button class="plain" data-x="${i}" aria-label="Remove the ${esc(label(t.id))} trade of ${day(t.date)}">Remove</button></td></tr>`).join('')}</tbody></table></div></div>`}`
}
$('portOut').addEventListener('change', e => { const id = e.target.dataset.p; if (!id) return; const v = +e.target.value; if (v > 0) P.prices[id] = { price: v, date: today() }; else delete P.prices[id]; save(); drawPortfolio(false) })
$('portOut').addEventListener('click', e => {
  const x = e.target.dataset.x; if (x == null) return
  const rest = P.trades.filter((_, i) => i !== +x), bad = oversold(rest)
  if (bad) { $('pMsg').textContent = `Remove the sale of ${label(bad.id)} on ${day(bad.date)} first.`; return }
  P.trades = rest; $('pMsg').textContent = 'Trade removed.'; save(); if (!rest.length) showExample(); loadPrices()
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
  const mine = example ? [] : P.trades, other = mine.find(x => x.id === id && x.kind !== t.kind); if (other) return err('That name is already used by a different kind of holding.')
  if (!valid(t)) return err('Check the date, quantity and price.')
  if (oversold([...mine, t])) return err('That sale is for more than you held on that date. Add the purchase first.')
  if (example) { P = { trades: [], prices: {}, names: {} }; example = false }
  if (f) P.names[id] = $('tFund').querySelector('input').value
  P.trades.push(t); err(''); $('tQty').value = ''; $('tPrice').value = ''; $('pMsg').textContent = ''; save(); loadPrices(); $('portOut').scrollIntoView({ block: 'start' })
}
const replaceOk = () => example || confirm(`This replaces your ${P.trades.length} saved ${P.trades.length === 1 ? 'trade' : 'trades'}. Continue?`)
const HEAD = 'owner,txn_date,instrument,asset_type,txn_type,quantity,price'
function load(trades, prices, msg) { example = false; P = { trades, prices, names: {} }; $('pMsg').textContent = msg; save(); if (!trades.length) showExample(); loadPrices() }
$('pExport').onclick = () => {
  if (example) { $('pMsg').textContent = 'There are no trades to save yet.'; return }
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
$('pClear').onclick = () => { if (example) $('pMsg').textContent = 'There are no trades of yours to delete.'; else if (confirm('Delete all your trades from this browser? This can’t be undone.')) load([], {}, 'All trades deleted.') }

// ---------- pages ----------
const PAGES = ['home', 'replay', 'stock', 'fund', 'portfolio', 'project']; let opened
function route() {
  let [p, arg = ''] = location.hash.slice(1).split('/'); const how = p === 'how'; if (!PAGES.includes(p)) p = 'home'
  try { arg = decodeURIComponent(arg) } catch { arg = '' }
  PAGES.forEach(x => { $('p-' + x).hidden = x !== p })
  document.querySelectorAll('nav a').forEach(a => a.hash === (how ? '#how' : '#' + (p === 'replay' ? 'stock' : p)) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))
  if (how) requestAnimationFrame(() => $('how').scrollIntoView()); else if (opened && (p !== opened || p === 'home')) scrollTo(0, 0)
  if (p === 'home') { showWhy(); paintDesk() } else stopDesk()
  if (p === 'stock') { $('symHint').textContent = arg ? arg + '’s' : 'a stock’s'; $('symFull').textContent = arg || 'the symbol'; if (demo && !stockTurn) showSample(...PUMP, true) }
  if (p === 'fund') { const c = /^\d+(,\d+)*$/.test(arg) ? [...new Set(arg.split(','))].slice(0, MOST) : (fundShown || String(NIFTY)).split(','); if (c.join(',') !== fundShown) showFund(c) }
  if (p !== 'stock') stopBoard()
  if (p === 'replay') startReplay(); else stopReplay()
  if (p === 'portfolio' && p !== opened) loadPrices()
  opened = p; redraw.forEach((f, id) => { if ($(id)) f() })
}
addEventListener('hashchange', route); route()
