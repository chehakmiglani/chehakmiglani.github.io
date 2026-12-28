import data from './data.js';
import { Engine, load, parse } from './engine.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const num = n => n.toLocaleString('en-US');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN;
const rules = load(data.rules);
/** Buttons where one is selected. */
function choice(box, items, html, pick, cls = () => '') {
  box.innerHTML = items.map((x, i) => `<button type="button" class="${cls(x)}">${html(x, i)}</button>`).join('');
  [...box.children].forEach((b, i) => b.onclick = () => {
    [...box.children].forEach(o => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); });
    pick(items[i]);
  });
  return i => box.children[i].click();
}
const color = (code, words) => esc(code).replace(new RegExp(`(//[^\\n]*|(?:^|(?<=\\s))#[^\\n]*)|\\b(${words})\\b`, 'gm'), (all, c, k) => c ? `<span class="cm">${c}</span>` : `<span class="k">${k}</span>`);

const s = data.server;
$('funnel').innerHTML = [[s.lines, 'log lines'], [s.failed_logins, 'failed logins'], [s.alerts_before_grouping, 'alerts'], [s.incidents, 'incidents'], [s.false_alarms, 'false alarms']]
  .map(([n, t]) => `<li><b>${num(n)}</b>${t}</li>`).join('');

// ---- Console ----
let engine, rows, now, seq, selected, pinned, timer, paused = false, host = 1;
const stamp = t => new Date(t).toISOString().slice(0, 19) + 'Z';
const clock = t => new Date(t).toISOString().slice(5, 19).replace('T', ' ');
function emit(line, source = '/var/log/auth.log', quiet) {
  const raw = source === 'collector' ? line : `${stamp(now)} web-1 ${line}`;
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const event = parse({ id, host: 'web-1', source, line: raw, time: now });
  const row = { n: ++seq, event, result: engine.process(event) };
  row.alerts = row.result.filter(r => r.alert);
  rows.push(row);
  if (rows.length > 250) rows.shift();
  if (!quiet && !pinned) selected = row;
  return row;
}
const pid = () => 1000 + seq % 8000;
const fail = (ip, user) => emit(`sshd[${pid()}]: Failed password for ${user} from ${ip} port ${40000 + seq % 20000} ssh2`);
const login = (ip, user, quiet) => emit(`sshd[${pid()}]: Accepted publickey for ${user} from ${ip} port ${40000 + seq % 20000} ssh2`, undefined, quiet);
const sudo = (user, command) => emit(`sudo: ${user} : TTY=pts/0 ; PWD=/home/${user} ; USER=root ; COMMAND=${command}`);
const account = (name, uid, shell) => emit(`useradd[${pid()}]: new user: name=${name}, UID=${uid}, GID=${uid}, home=/home/${name}, shell=${shell}, from=/dev/pts/0`);
const address = () => `203.0.113.${host = host % 240 + 1}`;
const times = (n, step, f) => Array.from({ length: n }, () => () => { now += step; f(); });
const ATTACKS = [
  ['Fast password guessing', 'T1110, 30 in 30 s', () => { const a = address(); return times(30, SEC, () => fail(a, 'root')); }],
  ['One guess an hour', 'T1110, 20 hours', () => { const a = address(); return times(20, HOUR, () => fail(a, 'deploy')); }],
  ['12 addresses, one guess each', 'T1110, botnet', () => times(12, HOUR, () => fail(address(), 'backup'))],
  ['Root shell through find', 'T1548.003', () => [() => sudo('deploy', '/usr/bin/find . -exec /bin/sh ;')]],
  ['Read the password hashes', 'T1003.008', () => [() => sudo('deploy', '/usr/bin/cat /etc/shadow')]],
  ['Add a hidden account', 'T1136', () => [() => account('sysupd', 1001, '/bin/bash')]],
  ['Plant a cron job', 'T1053.003', () => [() => emit('cron_file_changed file=/etc/cron.d/update', 'collector')]],
  ['Empty auth.log', 'T1070.002', () => [() => emit('log_truncated file=/var/log/auth.log', 'collector')]],
];
const NORMAL = [
  ['Mistype a password', '3 times, then log in', () => { const a = `192.0.2.${20 + seq % 9}`; return [...times(3, 4 * SEC, () => fail(a, 'maria')), () => { now += 5 * SEC; login(a, 'maria'); }]; }],
  ['Upgrade packages', 'adds a system account', () => [() => sudo('maria', '/usr/bin/apt upgrade'), () => { now += 2 * SEC; account('redis', 112, '/usr/sbin/nologin'); }]],
  ['Open a root shell', 'a real false alarm', () => [() => sudo('maria', '/bin/bash')]],
];
const IDLE = [() => login(`192.0.2.${20 + seq % 9}`, 'maria', true), () => emit('CRON[812]: (root) CMD (run-parts /etc/cron.hourly)', undefined, true), () => emit('systemd[1]: Started session for user maria.', '/var/log/syslog', true)];
const idle = () => { now += 2 * SEC + Math.random() * 9 * SEC; IDLE[Math.random() * IDLE.length | 0](); };

function drawLog() {
  const l = $('log');
  l.innerHTML = rows.map(r => r.sep ? `<li class="sep">${esc(r.sep)}</li>` : `<li><button type="button" data-n="${r.n}" class="${r.alerts.length ? 'a' : r.result.some(x => x.hit) ? 'm' : ''} ${r === selected ? 'on' : ''}">${esc(r.event.source === 'collector' ? `${clock(r.event.time)} collector: ${r.event.raw}` : r.event.raw.replace(/^\S+/, clock(r.event.time)))}${r.alerts.map(a => `<br><em>alert: ${esc(a.rule.title)}</em>`).join('')}</button></li>`).join('');
  if (!pinned) l.scrollTop = l.scrollHeight;
  const inc = engine.incidents;
  $('cnt').textContent = `${inc.length} ${inc.length === 1 ? 'incident' : 'incidents'} in PostgreSQL`;
  $('inc').innerHTML = inc.map(i => `<tr><td>${i.id}</td><td>${esc(i.title)}</td><td>${i.technique}</td><td>${esc(i.subject.slice(0, 60))}</td><td class="${i.level}">${i.level}</td><td class="n">${i.alerts}</td><td class="n">${i.matches}</td><td>${clock(i.first)}${i.last > i.first ? ` to ${clock(i.last)}` : ''}</td></tr>`).join('') || '<tr><td colspan="8">None yet</td></tr>';
}
function drawInspector() {
  if (!selected) return;
  const { event: e, result, alerts } = selected, { raw, message, time, ...rest } = e;
  const json = JSON.stringify({ ...rest, id: e.id.slice(0, 12) + '…', time: stamp(time) }, null, 2);
  const why = r => r.clauses.length ? esc(r.clauses.join(', ')) : '';
  const row = r => {
    const l = r.rule.limit, state = r.alert ? 'ALERT' : l && r.hit ? `${r.count} / ${l.need}` : r.clauses.length && !r.hit ? 'filtered' : r.hit ? 'match' : 'no match';
    return `<div class="r ${r.hit ? 'h' : ''} ${r.alert ? 'x' : ''}"><span>${esc(r.rule.title)}</span><span>${state}</span>${l && r.hit ? `<i class="meter ${r.alert ? 'full' : ''}"><i style="width:${Math.min(100, r.count / l.need * 100)}%"></i></i><small>${l.distinct ? 'different ' + l.distinct : 'events'} in ${l.text} by ${esc(r.group)}${r.alert ? '. Counter starts again.' : ''}</small>` : why(r) ? `<small>${why(r)}</small>` : ''}</div>`;
  };
  const order = [...result].sort((a, b) => (b.alert | 0) - (a.alert | 0) || b.hit - a.hit || b.clauses.length - a.clauses.length);
  $('insp').innerHTML = `<h3>1. Raw line, from ${esc(e.source)}</h3><pre>${esc(raw)}</pre>
<h3>2. Parsed into the common format</h3><pre>${esc(json).replace(/&#34;(\w+)&#34;:/g, '<span class="k">$1</span>:')}</pre>
<h3>3. Checked against ${rules.length} rules</h3>${order.map(row).join('')}
<h3>4. Written to PostgreSQL</h3><pre>${alerts.map(a => `${a.joined ? `update incident ${a.incident}: joined` : `insert incident ${a.incident}: opened`}\ninsert alert (${esc(a.rule.technique)}, ${e.id.slice(0, 12)}…)`).join('\n') || 'nothing to write, only the offset is committed'}</pre>`;
}
const draw = () => { drawLog(); drawInspector(); };
function play(title, steps) {
  clearTimeout(timer);
  if (pending.length) pending.splice(0).forEach(f => f()); // finish the last one first
  pinned = false;
  rows.push({ sep: `# ${title}` });
  pending = steps;
  const first = seq;
  const end = () => { if (!pinned) selected = rows.findLast(r => r.n > first && r.alerts.length) || selected; draw(); };
  const next = () => {
    pending.shift()();
    if (!pending.length) return end();
    draw(); timer = setTimeout(next, 110);
  };
  if (calm) { pending.splice(0).forEach(f => f()); end(); } else next();
}
let pending = [];
function reset() { clearTimeout(timer); pending = []; engine = new Engine(rules); rows = []; seq = 0; now = Date.now(); selected = null; pinned = false; for (let i = 0; i < 5; i++) idle(); selected = rows.at(-1); }
const label = x => `${x[0]}<small>${x[1]}</small>`;
const attack = choice($('atk'), ATTACKS, label, x => { [...$('ok').children].forEach(b => b.classList.remove('on')); play(x[0], x[2]()); });
choice($('ok'), NORMAL, label, x => { [...$('atk').children].forEach(b => b.classList.remove('on')); play(x[0], x[2]()); });
$('log').onclick = e => { const b = e.target.closest('button'); if (!b) return; selected = rows.find(r => r.n === +b.dataset.n); pinned = true; const top = $('log').scrollTop; draw(); $('log').scrollTop = top; $('log').querySelector('.on')?.focus({ preventScroll: true }); };
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; };
$('reset').onclick = () => { reset(); draw(); };
/** What sudo would log: the shell removes quotes, handles > | ; & itself, and sudo writes the full path. */
function logged(text) {
  const words = []; let w = null, q = '', cut = false;
  for (let i = 0; i < text.length && !cut; i++) {
    const c = text[i];
    if (q) { if (c === q) q = ''; else w += c; }
    else if (c === '"' || c === "'") { q = c; w ??= ''; }
    else if (c === '\\') w = (w ?? '') + (text[++i] ?? '');
    else if (/\s/.test(c)) { if (w !== null) words.push(w); w = null; }
    else if ('>|;&'.includes(c)) cut = true;
    else w = (w ?? '') + c;
  }
  if (w) words.push(w);
  if (words[0] === 'sudo') words.shift();
  if (/^-[is]$/.test(words[0])) words[0] = '/bin/bash';
  if (!words.length) return null;
  if (!words[0].startsWith('/')) words[0] = '/usr/bin/' + words[0];
  return words.join(' ');
}
$('cmd').onsubmit = e => { e.preventDefault(); const c = logged($('c').value); if (!c) return; document.querySelectorAll('.side .on').forEach(b => b.classList.remove('on')); play(`sudo ${$('c').value}`, [() => { now += SEC; sudo('deploy', c); }]); };
document.querySelector('.try').onclick = e => { if (e.target.dataset.c) { $('c').value = e.target.dataset.c; $('cmd').requestSubmit(); } };
reset(); attack(0);
setInterval(() => { if (!paused && !pinned && !pending.length && !document.hidden) { idle(); drawLog(); } }, 3000);

// ---- Evade: the same engine, fed with a day of guesses ----
const PASSWORD = ['ssh_password_guessing.yml', 'ssh_slow_guessing.yml', 'ssh_many_addresses.yml'].map(f => rules.find(r => r.file === f));
const span = ms => ms < MIN ? `${Math.round(ms / SEC)} s` : ms < HOUR ? `${+(ms / MIN).toFixed(1)} min` : `${+(ms / HOUR).toFixed(1)} h`;
function evade() {
  const gap = Math.round(3 * 3600 ** ($('gap').value / 100)) * SEC, ips = +$('ips').value; // 3 s to 3 h
  $('gapo').textContent = span(gap); $('ipso').textContent = ips;
  const e = new Engine(PASSWORD), top = [0, 0, 0];
  let guesses = 0, hit = null, at = 0;
  for (let t = 0; t < 24 * HOUR && !hit; t += gap) for (let i = 0; i < ips && !hit; i++) {
    at = t + i * gap / ips; if (at >= 24 * HOUR) break;
    const result = e.process(parse({ id: String(guesses++), host: 'web-1', source: '/var/log/auth.log', time: at, line: `2026-12-28T00:00:00Z web-1 sshd[1]: Failed password for root from 198.51.100.${i + 1} port 22 ssh2` }));
    result.forEach((r, k) => { top[k] = Math.max(top[k], r.count || 0); if (r.alert) hit = r; });
  }
  $('verdict').className = `verdict ${hit ? 'bad' : 'good'}`;
  $('verdict').textContent = hit ? `Caught after ${guesses} guesses, ${at < SEC ? 'at once' : `in ${span(at)}`}` : `Not caught, with ${guesses} guesses in 24 hours`;
  $('meters').innerHTML = PASSWORD.map((r, k) => `<div class="mt"><div><span>${esc(r.title)}</span><b>${top[k]} / ${r.limit.need}</b></div><div class="meter ${top[k] >= r.limit.need ? 'full' : ''}"><i style="width:${Math.min(100, top[k] / r.limit.need * 100)}%"></i></div><span class="mono">${r.limit.distinct ? 'different addresses per account' : 'failures per address'} in ${r.limit.text}</span></div>`).join('');
  $('evn').textContent = hit ? 'The highest count each rule reached before the first alert.' : 'This is a real blind spot. Staying quiet limits you to 9 addresses with 19 guesses each: 171 a day against one account. Turning off password login closes it.';
}
$('gap').oninput = $('ips').oninput = evade; evade();

// ---- Pipeline ----
const STAGES = [
  ['Collector', 'Python', 'One small process on every host.', ['Saves its place in a file only after Kafka has confirmed the lines.', 'Gives every line a fixed ID, a SHA-256 hash, so a line sent twice is counted once.', 'Watches what logs leave out: cron folders, /etc/passwd, and logs that are emptied, removed or rewritten.', 'Sends a heartbeat every 30 s. Two minutes without one opens an incident.']],
  ['logs.raw', '6 partitions', 'Untouched lines, exactly as read.', ['Keyed by host, so the lines of one host stay in order on one partition.', 'Buffers everything while the detector is down.'], 'topic'],
  ['Normalizer', 'Java', 'Turns sshd, sudo, useradd and cron lines into one event format.', ['The user name in a failed login is chosen by the attacker, who can write "from 1.2.3.4" in it. The pattern is anchored at the end, so it takes the address sshd wrote.', 'Cuts lines at 8,192 characters, because the attacker controls what the regular expressions read.', 'Expands "message repeated 9 times" into a count of nine.']],
  ['logs.events', '6 partitions', 'The common format. You can see it in the console above.', ['Any rule can be replayed against it, whatever program wrote the line.', 'Also keyed by host, so a counter never needs data from another partition.'], 'topic'],
  ['Rule engine', 'Java, 3 threads', 'Sigma rules and sliding windows.', ['Uses the time in the log, not the time of arrival, so a delayed batch is judged correctly.', 'One engine per partition, used by one thread, so no locks.', 'Keeps at most 50,000 windows each and drops the least recently used, so a flood of fake addresses cannot fill the memory.', 'Windows over 10 minutes are saved in the database. Shorter ones are rebuilt by reading recent events again.']],
  ['PostgreSQL', '17', 'The record of alerts and incidents.', ['unique (rule_id, event_id) makes a repeated alert harmless.', 'Alerts and window counts are saved in one transaction: both or neither.', 'Alerts for the same thing join one incident until it has been quiet for 30 minutes, or for the span of the rule if that is longer.']],
  ['Grafana + API', 'read-only', 'For the person on duty.', ['The database account Grafana uses cannot write.', 'The REST API needs a key. It lists incidents and marks false alarms.']],
  ['logs.dead', 'topic', 'Lines the normalizer could not read.', ['Kept instead of dropped, and counted, so a new log format shows up as a number and not as silence.'], 'topic out', 3],
  ['alerts', 'topic', 'A feed for other systems, such as a ticket queue.', ['Sent only after the database has the alert, so nobody acts on one that was never saved.'], 'topic out', 5],
];
const stage = choice($('arch'), STAGES, x => `<b>${x[0]}</b><small>${x[1]}</small>`, x => {
  $('detail').innerHTML = `<div><h3>${x[0]}</h3><p class="note">${x[2]}</p></div><ul>${x[3].map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
}, x => x[4] || '');
STAGES.forEach((x, i) => { if (x[5]) $('arch').children[i].style.gridColumn = innerWidth > 1100 ? x[5] : ''; });
addEventListener('resize', () => STAGES.forEach((x, i) => { if (x[5]) $('arch').children[i].style.gridColumn = innerWidth > 1100 ? x[5] : ''; }));
stage(4);

// ---- Failure model ----
const MODES = [['Nothing fails', ''], ['Kill the detector', 'kill'], ['Database down', 'db'], ['Die between save and commit', 'late'], ['Wrong design: commit first', 'wrong']];
function* model(mode) {
  const st = { committed: 0, window: 0, alerts: 0 };
  const step = (text, cls = '') => ({ text, cls, ...st });
  const rebuild = function* () {
    st.window = st.committed; yield step(`read events 0 to ${st.committed - 1} again, alerts ignored: window = ${st.window}`);
  };
  st.window = 6; yield step('batch 1, events 0 to 5: window = 6, no alert');
  st.committed = 6; yield step('commit offset 6');
  if (mode === 'kill') { st.window = 0; yield step('detector killed, memory is gone', 'bad'); yield step('new detector starts at offset 6'); yield* rebuild(); }
  st.window = 10; yield step('batch 2, events 6 to 9: window = 10, limit reached');
  if (mode === 'wrong') {
    st.committed = 10; yield step('commit offset 10 before saving');
    st.window = 0; yield step('detector killed, the alert was only in memory', 'bad');
    yield step('new detector starts at offset 10: nothing left to read', 'bad'); return;
  }
  if (mode === 'db') { yield step('insert alert: database unavailable', 'bad'); st.window = 0; yield step('go back to offset 6, wait 2 s'); yield* rebuild(); st.window = 10; yield step('events 6 to 9 again: window = 10'); }
  st.alerts = 1; yield step('transaction: insert alert, save windows', 'good');
  if (mode === 'late') {
    st.window = 0; yield step('detector killed, offset 10 was never committed', 'bad'); yield* rebuild();
    st.window = 10; yield step('events 6 to 9 again: the same alert is raised'); yield step('(rule_id, event_id) already exists: skipped', 'good');
  }
  st.committed = 10; yield step('commit offset 10');
}
let ftimer;
choice($('modes'), MODES, x => x[0], ([, mode]) => {
  clearInterval(ftimer);
  const it = model(mode); $('trace').innerHTML = ''; $('fv').textContent = ''; $('fv').className = 'verdict';
  let st = { committed: 0, window: 0, alerts: 0 };
  const show = () => {
    $('cells').innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < st.committed ? 'done' : i < st.window ? 'mem' : ''}">${i}</i>`).join('');
    $('state').innerHTML = [['Committed offset', st.committed], ['Window in memory', st.window], ['Alerts in database', st.alerts]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  };
  const next = () => {
    const { value, done } = it.next();
    if (done) {
      clearInterval(ftimer);
      const tested = mode === 'kill' || mode === 'db';
      $('fv').textContent = st.alerts ? `One alert, with all 10 events${tested ? '. The real system gave the same result.' : '.'}` : 'The attack is never reported.';
      $('fv').classList.add(st.alerts ? 'good' : 'bad');
      return false;
    }
    st = value; show(); $('trace').insertAdjacentHTML('beforeend', `<li class="${st.cls}">${esc(st.text)}</li>`); return true;
  };
  show(); if (calm) while (next()); else { next(); ftimer = setInterval(next, 650); }
})(1);
$('code1').innerHTML = color(`// Together, so a count and the alert it led to
// are saved or lost as one.
saved = tx.execute(s -> {
    partitions.forEach(p -> windows.save(
        p.partition(), states.get(p).engine.takeChanged()));
    return store.save(alerts);
});
// on failure: rewind to the last commit and return

saved.forEach(a -> kafka.send(Topics.ALERTS, a.host(), json(a)));
if (!done.isEmpty()) consumer.commitSync(done);`, 'return|if|new');
$('code2').innerHTML = color(`update incident set
    alert_count = alert_count + 1,
    match_count = match_count + :matches,
    last_seen = greatest(last_seen, :t)
where id = (
    select id from incident
    where group_key = :key
      and status in ('open', 'investigating')
      and :t between first_seen - make_interval(secs => :gap)
                 and last_seen + make_interval(secs => :gap)
    order by last_seen desc limit 1)
returning id`, 'update|set|where|select|from|and|in|between|order by|desc|limit|returning');

// ---- Rules ----
choice($('files'), data.rules, r => r.file, r => {
  $('yaml').innerHTML = r.text.split('\n').map(l => {
    if (/^\s*#/.test(l)) return `<span class="cm">${esc(l)}</span>`;
    const m = /^(\s*(?:- )?)([\w|-]+)(:)(.*)$/.exec(l);
    return m ? `${m[1]}<span class="k">${esc(m[2])}</span>:<span class="s">${esc(m[4])}</span>` : esc(l);
  }).join('\n'); $('yaml').scrollTop = 0;
})(data.rules.findIndex(r => r.file === 'sudo_abuse.yml'));

// ---- Results ----
const KIND = { T1110: 'Password guessing', 'T1548.003': 'Root through sudo', T1136: 'New accounts', 'T1053.003': 'Cron jobs', 'T1070.002': 'Clearing logs' };
$('mx').innerHTML = Object.entries(KIND).map(([t, name]) => `<div class="mxr"><span>${name}<small>${t}</small></span>${['known', 'unseen'].map(set => {
  const xs = data[set].filter(a => a[0] === t);
  return `<div>${xs.map(a => `<button type="button" class="cell ${a[2] ? '' : 'miss'}" data-t="${esc(`${a[1]}: ${a[2] ? `caught in ${a[3]} s` : 'missed'}`)}" aria-label="${esc(`${a[1]}: ${a[2] ? 'caught' : 'missed'}`)}">${a[2] ? '' : '×'}</button>`).join('')}<b>${xs.filter(a => a[2]).length} of ${xs.length}</b><small>${set}</small></div>`;
}).join('')}</div>`).join('');
const total = set => `${data[set].filter(a => a[2]).length} of ${data[set].length}`;
const summary = `Known attacks: ${total('known')}. Unseen attacks: ${total('unseen')}, and none of 18 unseen normal activities raised an alarm.`;
$('read').textContent = summary;
const read = e => { const c = e.target.closest('button.cell'); if (c) $('read').textContent = c.dataset.t; };
$('mx').onpointerover = $('mx').onfocusin = $('mx').onclick = read; $('mx').addEventListener('focusin', read);
$('mx').onpointerleave = () => { $('read').textContent = summary; };
$('load').innerHTML = [['Burst, as fast as possible', 'burst'], ['Steady traffic', 'steady'], ['Password flood, 5,000 addresses', 'flood']].map(([t, k]) => {
  const l = data.load[k]; return `<tr><td>${t}</td><td class="n">${num(l.events)}</td><td class="n">${num(l.events_per_second)}</td><td class="n">${l.delay_seconds_median} s</td><td class="n">${l.delay_seconds_max} s</td><td class="n">${l.attacks_found} of ${l.attacks_planted}</td></tr>`;
}).join('');

const links = [...document.querySelectorAll('.pill a')];
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.hash === `#${e.target.id}`)); }), { rootMargin: '-45% 0px -50%' });
document.querySelectorAll('section[id]').forEach(x => seen.observe(x));
