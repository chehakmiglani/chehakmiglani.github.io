import { decide } from './engine.js'

const JA = {
  title: 'PayMamori｜すべての決済に不正チェックを', navInside: '仕組み', navCrash: '停止テスト', navModel: 'モデル',
  h1: 'この決済、消せますか？', lede: 'PayMamori は、すべての決済の不正をチェックし、障害が起きても 1 件につき 1 回だけ判定します。決済を送ったり、サービスを停止したりして確かめてください。',
  tabLive: '判定の一覧', tabOwn: '決済を送る', type: '種類', PAYMENT: '店舗での支払い', TRANSFER: '送金', CASH_OUT: '現金の引き出し', amount: '金額', from: '送金元の残高', to: '受取側の残高', hour: '時刻',
  recent: '過去 1 時間の支払い回数', down: '口座の履歴を取得できない', go: 'この決済を送る',
  nIn: '受信', nWait: 'Kafka で待機中', nA: '承認', nR: '要確認', nB: '拒否',
  insideTitle: '決済を守る 4 つの仕組み',
  k1: 'Kafka が決済を預かる', k2: '判定が確実に保存されるまで、決済はここに残ります。サービスが停止しても、同じ決済をもう一度読み込みます。', k3: '6 パーティション、1 回に最大 200 件',
  d1: 'Redis が履歴を覚える', d2: '1 つのスクリプトで、送金元と受取側の過去 24 時間の履歴を読み取り、新しい決済を記録します。この処理は途中で分割されません。', d3: 'バッチごとに 1 回の呼び出し、48 時間保持',
  g1: 'ゲートが判定する', g2: '2 つのルールと XGBoost モデルが Java サービスの中で動きます。結果は、承認、要確認、拒否のいずれかです。', g3: '決定木 203 本、入力 16 個',
  p1: 'PostgreSQL が判定を確定する', p2: '決済 ID が主キーなので、2 回目の判定はデータベースが受け付けません。更新と削除も拒否します。', p3: '決済 ID 1 つに、判定は 1 つ',
  crashTitle: '本物のサービスも停止させました', crash: '上のマシンはアニメーションです。こちらは本体のシステムの記録です。毎秒 2,000 件の決済が届く中で、判定サービスを 2 台とも停止しました。60,000 件すべてが 1 回ずつ判定されました。',
  received: '受信した決済', decided: '判定した決済', t0: 'テストの記録', t1: '決済件数', t2: '欠落', t3: '二重判定', t4: '最長の停止時間',
  n1: '通常運転（毎秒 4,000 件）', n2: '判定サービスを 2 台とも停止', n3: 'Kafka、PostgreSQL、Redis を停止', s1: '1.8 秒', s2: '30 秒', s3: '58 秒',
  modelTitle: '過去の決済で学習し、その後の決済で評価', gainTitle: 'モデルが重視している入力', accTitle: '学習に使っていない 1,293,523 件での結果',
  c0: '判定', c1: '実際に不正だった割合', c2: '不正を検出できた割合', o1: '拒否', o2: '拒否または要確認',
  acc: '高い数値が出ているのは、学習データの PaySim がシミュレーションで、不正を見つけやすいためです。実際の不正検知ははるかに困難です。',
  nameTitle: '「PayMamori」の由来', name: '決済を表す「Pay」と、日本語の「守り」を組み合わせました。ロゴは、身を守るために持ち歩く「お守り」の形です。',
  realTitle: 'このページで動いているもの', real: 'モデル、ルール、しきい値は本体のシステムと同じもので、ブラウザー内で動きます。入力した内容はどこにも送信されません。流れている決済は架空のもので、Java、Kafka、Redis、PostgreSQL はこのページでは動いていません。個人のプロジェクトであり、決済事業者ではありません。',
  by: '設計・開発：', tech: '技術的な詳細を読む', credit: '学習データ：PaySim（E. A. Lopez-Rojas ほか、CC BY-SA 4.0）。テストは 2026 年 12 月 27 日の記録です。',
}

const SAY = {
  en: {
    lRedis: '24 hours of history', lPg: 'one final decision each', lKafka: 'payments wait safely here', lGate: '203 trees and 2 rules',
    scene: 'Payments ride a belt from Kafka to a gate, where the model decides them. They then go to one of three boxes: approved, review or blocked.',
    APPROVE: 'Approved', REVIEW: 'Sent to review', BLOCK: 'Blocked', REPEAT: 'Already decided', yours: 'yours',
    kill: 'Stop the service', start: 'Start it again', pause: 'Pause', play: 'Play',
    stopped: n => `Service stopped. ${n} ${n === 1 ? 'payment is' : 'payments are'} waiting, none lost.`, catching: n => `Service running again. ${n} left to catch up.`,
    caught: (n, lost, twice) => `Caught up. ${n} waited, ${lost} lost, ${twice} decided twice.`,
    short: { ACCOUNT_EMPTIED: 'takes almost all of the balance', MANY_TRANSFERS: '4 or more payments in an hour', noHistory: 'history unavailable', risky: 'the model found risk', clear: 'low risk', REPEAT: 'the first decision stands' },
    ACCOUNT_EMPTIED: 'Rule: it takes almost all of the sender’s money', MANY_TRANSFERS: 'Rule: the sender made 4 or more payments in the past hour',
    noHistory: 'The account history could not be read, so it is not approved automatically', clear: 'No rule matched, and the model’s risk score is under the review limit',
    high: s => `Model: risk score ${s}. It blocks from 0.547`, mid: s => `Model: risk score ${s}. It asks for review from 0.0002`, low: s => `Model: risk score ${s}, which is low by itself`,
    of: (a, pct) => `${a}, ${pct} of the balance`, way: 'On its way to the gate', wait: 'Waiting in Kafka', wait2: 'The service is stopped. Start it again and this payment will be decided.',
    again: 'Send the same payment again', first: 'The payment ID stays the same, so it can’t be decided twice.', repeat: n => `Received ${n} times, decided once. The first decision stands.`,
    number: 'Enter whole numbers in the amount and balance boxes. The amount must be at least 1.', tooMuch: 'The amount is larger than the sender’s balance, so a bank would refuse it before any fraud check.',
    load: 'The model could not be loaded. Check your connection and reload the page.',
    presets: ['Shop purchase', 'Whole balance sent at 3 a.m.', 'Whole balance withdrawn', 'Sixth transfer in an hour'],
    gain: ['Share of the balance taken', 'Time of day', 'Receiver’s balance', 'Balance left afterwards', 'Amount', 'All other inputs'],
    killed: 'Service killed', axis: 'seconds since the test began', second: 'Second', chart: 'Received payments rise steadily to 60,000. Decided payments stop near 17,000 for 30 seconds, then catch up at 60,000.',
  },
  ja: {
    lRedis: '24 時間の履歴', lPg: '判定は 1 件に 1 つ', lKafka: '決済はここで安全に待機', lGate: '決定木 203 本とルール 2 つ',
    scene: '決済がベルトで Kafka からゲートに運ばれ、モデルが判定します。その後、承認、要確認、拒否の 3 つの箱に分かれます。',
    APPROVE: '承認', REVIEW: '要確認', BLOCK: '拒否', REPEAT: '判定済み', yours: 'あなたの決済',
    kill: 'サービスを停止', start: '再開する', pause: '一時停止', play: '再生',
    stopped: n => `サービス停止中。${n} 件が待機中、欠落は 0 件です。`, catching: n => `サービスを再開しました。残り ${n} 件を処理中です。`,
    caught: (n, lost, twice) => `処理が追いつきました。待機 ${n} 件、欠落 ${lost} 件、二重判定 ${twice} 件。`,
    short: { ACCOUNT_EMPTIED: '残高のほぼ全額', MANY_TRANSFERS: '1 時間に 4 回以上', noHistory: '履歴を取得できない', risky: 'モデルがリスクを検出', clear: 'リスクは低い', REPEAT: '最初の判定が有効' },
    ACCOUNT_EMPTIED: 'ルール：送金元の残高をほぼすべて引き出している', MANY_TRANSFERS: 'ルール：送金元が過去 1 時間に 4 回以上支払っている',
    noHistory: '口座の履歴を確認できないため、自動では承認しません', clear: 'ルールに該当せず、モデルのリスクスコアも確認基準を下回っています',
    high: s => `モデル：リスクスコア ${s}（0.547 以上で拒否）`, mid: s => `モデル：リスクスコア ${s}（0.0002 以上で要確認）`, low: s => `モデル：リスクスコア ${s}（スコア自体は低い）`,
    of: (a, pct) => `${a}（残高の ${pct}）`, way: 'ゲートに向かっています', wait: 'Kafka で待機中', wait2: 'サービスが停止しています。再開すると、この決済が判定されます。',
    again: '同じ決済をもう一度送る', first: '決済 ID は同じなので、2 回判定されることはありません。', repeat: n => `${n} 回受信しましたが、判定は 1 回です。最初の判定が有効です。`,
    number: '金額と残高は整数で入力してください。金額は 1 以上にしてください。', tooMuch: '金額が送金元の残高を超えています。銀行では、不正チェックの前に拒否されます。',
    load: 'モデルを読み込めませんでした。接続を確認して、ページを再読み込みしてください。',
    presets: ['店舗での買い物', '午前 3 時に全額を送金', '全額を引き出し', '1 時間で 6 回目の送金'],
    gain: ['残高に占める金額の割合', '時刻', '受取側の残高', '決済後の残高', '金額', 'その他の入力'],
    killed: 'サービスを強制停止', axis: 'テスト開始からの秒数', second: '秒', chart: '受信件数は 60,000 件まで一定に増加。判定件数は約 17,000 件で 30 秒間止まり、その後 60,000 件に追いつく。',
  },
}

const PRESETS = [
  { type: 'PAYMENT', amount: 1200, from: 85000, to: 0, hour: 14, recent: 0 },
  { type: 'TRANSFER', amount: 85000, from: 85000, to: 0, hour: 3, recent: 0 },
  { type: 'CASH_OUT', amount: 85000, from: 85000, to: 30000, hour: 14, recent: 0 },
  { type: 'TRANSFER', amount: 5000, from: 85000, to: 40000, hour: 14, recent: 5 },
]

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
const fmt = n => n.toLocaleString('en-US'), clock = h => `${String(h).padStart(2, '0')}:00`
const form = $('#form'), EN = { title: document.title }
$$('[data-t]').forEach(e => { EN[e.dataset.t] = e.textContent })

let model, lang = 'en'
const say = () => SAY[lang], word = k => (lang === 'ja' ? JA[k] : EN[k])

/* ---------- Deciding ---------- */

function judge(p) {
  const cents = p.recent * p.amount * 100
  const sent = { count1h: p.recent, count24h: p.recent, cents1h: cents, cents24h: cents }
  return decide(model, { type: p.type, amount: p.amount * 100, from: p.from * 100, to: p.to * 100, hour: p.hour, merchant: p.type === 'PAYMENT' }, p.down ? {} : sent, {}, !p.down)
}

// Made-up payments. Emptied accounts are far more common here than in real life, so that every box gets some.
function invent() {
  const r = Math.random, kind = r(), from = Math.round(10 ** (3 + r() * 2.3))
  const p = { from, hour: r() < 0.8 ? 8 + Math.floor(r() * 14) : Math.floor(r() * 7), recent: r() < 0.05 ? 5 : 0 }
  if (kind < 0.5) return { ...p, type: 'PAYMENT', to: 0, amount: Math.ceil(from * (0.01 + r() * 0.3)) }
  if (kind < 0.76) return { ...p, type: 'TRANSFER', to: Math.round(r() * from), amount: Math.ceil(from * (0.05 + r() * 0.4)) }
  return { ...p, type: r() < 0.6 ? 'TRANSFER' : 'CASH_OUT', to: Math.round(r() * from), amount: from }
}

/* ---------- The machine ---------- */

const NS = 'http://www.w3.org/2000/svg', GATE = 172, FRONT = 96, GAP = 54, COLS = 9
const LANE = { APPROVE: -62, REVIEW: 34, BLOCK: 140 }, INK = { APPROVE: '#12a866', REVIEW: '#ff8a14', BLOCK: '#d01825' }
const store = new Map() // payment id -> its one decision, like the PostgreSQL table
const count = { in: 0, APPROVE: 0, REVIEW: 0, BLOCK: 0 }
let waiting = [], leaving = [], seen = new Set(), feed = []
let running = true, playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
let seq = 1041, clockMs = 0, nextIn = 0, nextOut = 0, cols = 0, outage = null, caughtAt = 0, twice = 0, last = 0

function arrive(p, { id = `PM-${++seq}`, own = false } = {}) {
  const g = document.createElementNS(NS, 'g')
  g.innerHTML = `<g transform="matrix(.866 .5 -.866 .5 0 0)"><rect x="-14" y="-21" width="34" height="48" rx="2" fill="#d3cbc7"/><rect x="-17" y="-24" width="34" height="48" rx="2" fill="${own ? '#f3c55c' : '#fff'}"/><path d="M-10-14H10M-10-6H10M-10 2H3" stroke="${own ? '#7a5200' : '#bfb5b0'}" stroke-width="3"/><circle cx="5" cy="13" r="9" fill="none"/></g>`
  $('#slips').append(g)
  const s = { id, p, own, g, x: -420, y: 30, z: 14, col: null }
  if (!seen.has(id)) { seen.add(id); count.in++ }
  if (!running || waiting.some(w => w.col !== null)) s.col = cols++ % COLS
  if (outage && !running) outage.ids.add(id)
  waiting.push(s)
}

function settle(s) {
  waiting.splice(waiting.indexOf(s), 1)
  const known = store.get(s.id)
  if (known) { s.to = 'REPEAT' } else {
    const r = judge(s.p)
    if (store.has(s.id)) twice++
    store.set(s.id, r)
    count[r.decision]++
    s.to = r.decision
    const dot = s.g.querySelector('circle')
    dot.setAttribute('fill', INK[s.to])
  }
  s.age = 0
  leaving.push(s)
  flash('#wRedis'); if (!known) flash('#wPg')
  log(s, known ?? store.get(s.id))
  if (own?.id === s.id) { own.result = store.get(s.id); own.waiting = waiting.some(w => w.id === s.id); showOwn() }
  if (outage && running && ![...outage.ids].some(id => waiting.some(w => w.id === id))) {
    caughtAt = clockMs
    outage.done = [outage.ids.size, [...outage.ids].filter(id => !store.has(id)).length, twice]
  }
}

const lit = {}
function flash(k) { $(k).classList.add('on'); clearTimeout(lit[k]); lit[k] = setTimeout(() => $(k).classList.remove('on'), 160) }

const toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by))

function step(dt) {
  clockMs += dt * 1000
  if (clockMs >= nextIn && waiting.length < 400) { arrive(invent()); nextIn = clockMs + 620 + Math.random() * 420 }

  const backlog = waiting.filter(s => s.col !== null && !s.go)
  if (running && backlog.length && clockMs >= nextOut) { backlog[0].go = true; nextOut = clockMs + Math.min(170, 5000 / backlog.length) }
  const height = {}
  for (const s of [...waiting]) {
    if (s.col !== null && !s.go) {
      const level = (height[s.col] = (height[s.col] ?? -1) + 1)
      s.x = toward(s.x, FRONT - s.col * GAP, 460 * dt)
      s.z = toward(s.z, 14 + level * 6, 90 * dt)
    } else {
      s.x += (s.go ? 620 : s.own ? 300 : 165) * dt
      s.z = toward(s.z, 14, 60 * dt)
      if (s.x >= GATE) { s.x = GATE; settle(s) }
    }
  }
  for (const s of leaving) {
    s.age += dt
    if (s.to === 'REPEAT') { s.z += 110 * dt; s.g.setAttribute('opacity', Math.max(0, 1 - s.age * 1.6)) }
    else if (s.x < 330) s.x += 260 * dt
    else if (s.y !== LANE[s.to]) { s.x = 330; s.y = toward(s.y, LANE[s.to], 260 * dt) }
    else s.x += 260 * dt
  }
  leaving = leaving.filter(s => (s.to === 'REPEAT' ? s.age < 0.7 : s.x < 690) || s.g.remove())
  for (const s of [...waiting, ...leaving]) s.g.setAttribute('transform', `translate(${(680 + (s.x - s.y) * 0.866).toFixed(1)} ${(250 + (s.x + s.y) * 0.5 - s.z).toFixed(1)})`)
  numbers()
}

const put = (k, v) => { const e = $(k); if (e.textContent !== String(v)) e.textContent = v }
function numbers() {
  const ids = new Set(waiting.filter(s => !store.has(s.id)).map(s => s.id))
  put('#nIn', fmt(count.in)); put('#nWait', fmt(ids.size))
  put('#nA', fmt(count.APPROVE)); put('#nR', fmt(count.REVIEW)); put('#nB', fmt(count.BLOCK))
  let text = '', tone = ''
  if (!running) { text = say().stopped(ids.size); tone = 'bad' }
  else if (outage?.done) { if (clockMs - caughtAt < 12000) { text = say().caught(...outage.done); tone = 'good' } else outage = null }
  else if (outage) { text = say().catching([...outage.ids].filter(id => ids.has(id)).length); tone = 'good' }
  put('#status', text)
  $('#status').className = `status ${tone}`
}

function frame(t) {
  if (!playing) return
  // Small steps keep the motion right on slow screens. A long gap means the tab was hidden, so it is skipped.
  for (let left = Math.min(1, (t - last) / 1000 || 0); left > 0; left -= 0.04) step(Math.min(0.04, left))
  last = t
  requestAnimationFrame(frame)
}
function play(on) {
  if (on === playing) return
  playing = on
  if (on) requestAnimationFrame(t => { last = t; requestAnimationFrame(frame) })
  buttons()
}
function buttons() {
  $('#kill').textContent = running ? say().kill : say().start
  $('#pause').textContent = playing ? say().pause : say().play
}

$('#kill').onclick = () => {
  running = !running
  if (!running) {
    // Nothing on the belt has been stored yet, so all of it is read again after the restart.
    outage = { ids: new Set(waiting.map(s => s.id)) }
    cols = 0
    waiting.forEach(s => { s.go = false; s.col = cols++ % COLS })
  } else if (!outage.ids.size) outage = null
  $('#room').classList.toggle('off', !running)
  play(true)
  buttons(); numbers()
  if (own && !own.result) showOwn()
}
$('#pause').onclick = () => play(!playing)

/* ---------- Live list ---------- */

const shortReason = r => { const s = say().short; return r.rules.length ? r.rules.map(k => s[k]).join(lang === 'ja' ? '、' : ', ') : !r.historyAvailable ? s.noHistory : r.score >= model.review ? s.risky : s.clear }
function row({ id, p, own: mine, to }, r) {
  return el('li', {}, el('b', { className: to, textContent: say()[to] }), el('span', { className: 'mono', textContent: fmt(p.amount) }),
    el('small', { textContent: `${mine ? `${id} (${say().yours}), ` : ''}${word(p.type)}${lang === 'ja' ? '、' : ', '}${to === 'REPEAT' ? say().short.REPEAT : shortReason(r)}` }))
}
function log(s, r) {
  feed.unshift([s, r])
  const li = row(s, r)
  if (clockMs) li.className = 'new'
  $('#feed').prepend(li)
  if (feed.length > 40) { feed.pop(); $('#feed').lastChild.remove() }
}

/* ---------- The visitor's own payment ---------- */

let own = null, picked = 1, problemNow = ''
for (let h = 0; h < 24; h++) form.hour.append(new Option(clock(h), h))
for (let n = 0; n <= 10; n++) form.recent.append(new Option(n, n))
PRESETS.forEach((p, i) => $('.chips').append(el('button', { type: 'button', onclick: () => fill(i) })))

function fill(i) {
  picked = i
  const p = PRESETS[i]
  for (const k of ['type', 'hour', 'recent']) form[k].value = p[k]
  for (const k of ['amount', 'from', 'to']) form[k].value = fmt(p[k])
  form.down.checked = false
  mark()
  if (model) fail('')
}
const mark = () => $$('.chips button').forEach((b, i) => { b.textContent = say().presets[i]; b.setAttribute('aria-pressed', i === picked) })

// Commas, spaces and full-width digits are all fine to type.
const whole = k => {
  const t = form[k].value.normalize('NFKC').replace(/[,\s]/g, '')
  return /^\d{1,12}$/.test(t) ? Number(t) : NaN
}
function read() {
  const p = { type: form.type.value, amount: whole('amount'), from: whole('from'), to: whole('to'), hour: +form.hour.value, recent: +form.recent.value, down: form.down.checked }
  return { p, problem: !(p.amount >= 1) || isNaN(p.from) || isNaN(p.to) ? 'number' : p.amount > p.from ? 'tooMuch' : '' }
}
function fail(problem) {
  problemNow = problem
  $('#error').hidden = !problem
  $('#error').textContent = problem ? say()[problem] : ''
}

function submit() {
  if (!model) return
  const { p, problem } = read()
  fail(problem)
  if (problem) return
  own = { id: `PM-${++seq}`, p, times: 1 }
  ride()
}
function ride() {
  arrive(own.p, { id: own.id, own: true })
  own.waiting = true
  // While paused there is no movement to wait for, so decide it straight away.
  if (!playing && running) settle(waiting.at(-1))
  if (!playing) step(0)
  showOwn()
  $('#result').scrollIntoView({ block: 'nearest' })
}

function reasons(r) {
  const s = say(), n = r.score < 0.0001 ? '< 0.0001' : r.score > 0.9999 ? '> 0.9999' : r.score.toFixed(4)
  const out = r.rules.map(k => s[k])
  if (!r.historyAvailable) out.push(s.noHistory)
  if (r.score >= model.block) out.push(s.high(n))
  else if (r.score >= model.review) out.push(s.mid(n))
  else out.push(out.length ? s.low(n) : s.clear)
  return out
}

function showOwn() {
  const s = say(), { p, result: r, id, times } = own, box = $('#result')
  box.hidden = false
  if (!r) return box.replaceChildren(el('strong', { textContent: running ? s.way : s.wait }), el('p', { className: 'note', textContent: running ? id : s.wait2 }))
  const part = (p.amount / p.from) * 100, pct = part < 0.1 ? '< 0.1%' : `${part.toFixed(1).replace('.0', '')}%`
  const head = el('div', { className: 'head' })
  head.innerHTML = `<svg class="${r.decision}" aria-hidden="true"><use href="#${r.decision}"/></svg>`
  head.append(el('div', {}, el('strong', { textContent: s[r.decision] }), el('span', { textContent: s.of(fmt(p.amount), pct) })))
  box.replaceChildren(head, el('ul', {}, ...reasons(r).map(t => el('li', { textContent: t }))),
    el('button', { type: 'button', className: 'btn', textContent: s.again, disabled: own.waiting, onclick: () => { own.times++; ride() } }),
    el('p', { className: 'note', textContent: own.waiting ? (running ? s.way : s.wait) : times > 1 ? s.repeat(times) : s.first }))
}

form.addEventListener('submit', e => { e.preventDefault(); submit() })
form.addEventListener('input', () => { picked = -1; mark(); if (model && problemNow) fail(read().problem) })

function tab(name) {
  for (const [t, pane, k] of [['#tabLive', '#live', 'live'], ['#tabOwn', '#own', 'own']]) {
    $(t).setAttribute('aria-selected', k === name)
    $(t).tabIndex = k === name ? 0 : -1
    $(pane).hidden = k !== name
  }
}
$('#tabLive').onclick = () => tab('live')
$('#tabOwn').onclick = () => tab('own')
$('.tabs').onkeydown = e => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
  const other = $('.tabs [aria-selected=false]')
  other.click(); other.focus()
}
tab('live')

/* ---------- Recorded crash test ---------- */

// Payments [received, decided] in each second.
const RUN = [[4151,0],[1944,1010],[1976,1474],[2080,697],[2022,1869],[2025,2425],[1953,2932],[1936,3179],[2047,3690],[2028,197],[1989,0],[2000,0],[2046,0],[1954,0],[2000,0],[2000,0],[2000,0],[2000,0],[2012,0],[1988,0],[2012,0],[1995,0],[2003,0],[2033,0],[1957,0],[2000,0],[2004,0],[2041,0],[1804,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,2376],[0,5386],[0,5425],[0,7079],[0,5643],[0,7725],[0,7823],[0,1070]]
let ta = 0, td = 0
const PTS = [[0, 0, 0], ...RUN.map(([a, d], i) => [i + 1, (ta += a), (td += d)])]

function chart() {
  const box = $('#plot'), s = say(), W = Math.max(300, box.clientWidth), H = W < 600 ? 280 : 400, L = 42, R = 8, T = 30, B = 44, end = PTS.length - 1
  const X = v => L + (v / end) * (W - L - R), Y = v => H - B - (v / 60000) * (H - T - B)
  const line = k => 'M' + PTS.map(p => `${X(p[0]).toFixed(1)} ${Y(p[k]).toFixed(1)}`).join('L')
  let g = ''
  for (let v = 0; v <= 60000; v += 20000) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${L - 9}" y="${Y(v) + 4}" text-anchor="end">${v ? v / 1000 + 'k' : 0}</text>`
  for (let v = 0; v <= end; v += 10) g += `<text x="${X(v)}" y="${H - B + 20}" text-anchor="middle">${v}</text>`
  box.innerHTML = `<svg width="${W}" height="${H}" role="img" tabindex="0" aria-label="${s.chart}">${g}<text x="${W - R}" y="${H - 4}" text-anchor="end">${s.axis}</text>
    <line x1="${X(9)}" x2="${X(9)}" y1="${T - 5}" y2="${H - B}" stroke="var(--soft)" stroke-dasharray="3 4"/><text class="mark" x="${X(9)}" y="${T - 11}" text-anchor="middle">${s.killed}</text>
    <path d="${line(1)}" fill="none" stroke="var(--received)" stroke-width="2"/><path d="${line(2)}" fill="none" stroke="var(--decided)" stroke-width="2"/><g class="hover"></g></svg>`
  const svg = box.firstChild
  let at = 0
  const show = i => {
    at = Math.max(0, Math.min(end, i))
    const [t, a, d] = PTS[at], x = X(t)
    svg.querySelector('.hover').innerHTML = `<line x1="${x}" x2="${x}" y1="${T}" y2="${H - B}" stroke="var(--soft)"/><circle cx="${x}" cy="${Y(a)}" r="4.5" fill="var(--received)" stroke="var(--ground)" stroke-width="2"/><circle cx="${x}" cy="${Y(d)}" r="4.5" fill="var(--decided)" stroke="var(--ground)" stroke-width="2"/>`
    box.querySelector('.tip')?.remove()
    const tip = el('div', { className: 'tip' }, el('span', { textContent: `${s.second} ${t}` }), el('span', {}, `${word('received')} `, el('b', { textContent: fmt(a) })), el('span', {}, `${word('decided')} `, el('b', { textContent: fmt(d) })))
    tip.style[x > W / 2 ? 'right' : 'left'] = `${x > W / 2 ? W - x + 12 : x + 12}px`
    box.append(tip)
  }
  const hide = () => { svg.querySelector('.hover').innerHTML = ''; box.querySelector('.tip')?.remove() }
  svg.onpointermove = e => show(Math.round(((e.clientX - svg.getBoundingClientRect().left - L) / (W - L - R)) * end))
  svg.onpointerleave = svg.onblur = hide
  svg.onkeydown = e => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by) { e.preventDefault(); show(at + by) } }
}

const GAIN = [47.8, 18.3, 14.6, 9.1, 5.1, 5.1]

/* ---------- Language and start ---------- */

function speak(to) {
  lang = to
  document.documentElement.lang = to
  document.title = word('title')
  $$('[data-t]').forEach(e => { e.textContent = word(e.dataset.t) })
  $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === to))
  for (const k of ['lRedis', 'lPg', 'lKafka', 'lGate']) $(`#${k}`).textContent = say()[k]
  for (const k of ['APPROVE', 'REVIEW', 'BLOCK']) $(`#tag${k}`).textContent = word({ APPROVE: 'nA', REVIEW: 'nR', BLOCK: 'nB' }[k])
  $('#scene').setAttribute('aria-label', say().scene)
  $('#gain').replaceChildren(...GAIN.flatMap((v, i) => {
    const bar = el('i')
    bar.style.width = `${(v / GAIN[0]) * 100}%`
    return [el('dt', { textContent: say().gain[i] }), bar, el('dd', { className: 'mono', textContent: `${v}%` })]
  }))
  $('#feed').replaceChildren(...feed.map(([s, r]) => row(s, r)))
  mark(); fail(problemNow); buttons(); numbers()
  if (own) showOwn()
  chart()
}
$$('[data-lang]').forEach(b => { b.onclick = () => { speak(b.dataset.lang); try { localStorage.setItem('lang', lang) } catch {} } })

const asked = new URLSearchParams(location.search).get('lang')
let saved
try { saved = localStorage.getItem('lang') } catch {}
fill(1)
speak([asked, saved].find(l => l === 'en' || l === 'ja') ?? (navigator.language.startsWith('ja') ? 'ja' : 'en'))
new ResizeObserver(() => { if ($('#plot').clientWidth !== $('#plot svg').clientWidth) chart() }).observe($('#plot'))

try {
  const r = await fetch('model.json')
  if (!r.ok) throw new Error(r.status)
  model = await r.json()
  // Start with a machine that is already busy.
  for (let i = 0; i < 10; i++) { arrive(invent()); const s = waiting.at(-1); settle(s); s.g.remove(); leaving.pop() }
  for (const x of [130, -10, -160, -300]) { arrive(invent()); waiting.at(-1).x = x }
  waiting.sort((a, b) => b.x - a.x)
  step(0)
  if (playing) requestAnimationFrame(t => { last = t; requestAnimationFrame(frame) })
} catch (e) {
  console.error(e)
  $('#send').disabled = $('#kill').disabled = $('#pause').disabled = true
  tab('own')
  fail('load')
}
