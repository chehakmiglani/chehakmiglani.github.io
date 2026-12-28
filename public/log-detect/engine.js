// A small JavaScript version of the detector: LogParser, Selection, Condition, DetectionEngine and IncidentStore.
// tools/page_test.mjs runs the Java test cases against it.
const MIN = 6e4;

const HEADER = /^(\S+)\s+(\S+)\s+([^\s:\[]+)(?:\[(\d+)])?:\s?(.*)$/s;
const SSH_FAILED = /^Failed (?:password|keyboard-interactive\/pam|publickey) for (invalid user )?(.*) from (\S+) port (\d+)(?: ssh2)?$/;
const SSH_ACCEPTED = /^Accepted (\S+) for (.*) from (\S+) port (\d+) ssh2.*$/;
const SUDO = /^\s*(\S+) : (?:(?!TTY=|PWD=)(.+?) ; )?(?:TTY=(\S+) ; )?PWD=(.*?) ; USER=(\S+) ; (?:.*?)COMMAND=(.*)$/;
const NEW_USER = /^new user: name=([^,]+), UID=(\d+), GID=(\d+), home=([^,]*), shell=([^,]*)/;
const CRON = /^\((.+?)\) ([A-Z ]+?) \((.*)\)$/;
const COLLECTOR = /^(log_truncated|log_removed|cron_file_changed) file=(.*)$/;

export function parse({ id, host, source, line, time }) {
  const e = { id, time, host, source, service: 'collector', action: 'other', user: null, count: 1, attributes: {}, message: line, raw: line };
  const a = e.attributes;
  let m;
  if (source === 'collector') {
    if ((m = COLLECTOR.exec(line))) { e.action = m[1]; a.file = m[2]; }
    return e;
  }
  const h = HEADER.exec(line);
  if (!h) throw new Error('not a syslog line');
  if (h[4]) a.pid = h[4];
  const p = h[3].toLowerCase();
  e.service = p.startsWith('sshd') ? 'sshd' : p;
  e.message = h[5];
  if (e.service === 'sshd') {
    if ((m = SSH_FAILED.exec(e.message))) { e.action = 'ssh_login_failed'; e.user = m[2]; a.src_ip = m[3]; a.known_user = String(!m[1]); }
    else if ((m = SSH_ACCEPTED.exec(e.message))) { e.action = 'ssh_login_ok'; e.user = m[2]; a.auth_method = m[1]; a.src_ip = m[3]; }
  } else if (e.service === 'sudo' && (m = SUDO.exec(e.message))) {
    e.action = m[2] ? 'sudo_denied' : 'sudo_command'; e.user = m[1]; if (m[2]) a.reason = m[2]; a.run_as = m[5]; a.command = m[6];
  } else if (e.service === 'useradd' && (m = NEW_USER.exec(e.message))) {
    e.action = 'user_created'; e.user = m[1]; a.uid = m[2]; a.shell = m[5];
  } else if ((e.service === 'cron' || e.service === 'crontab') && (m = CRON.exec(e.message))) {
    e.user = m[1];
    if (e.service === 'cron' && m[2] === 'CMD') { e.action = 'cron_run'; a.command = m[3]; }
    else { e.action = `${e.service}_${m[2].toLowerCase().replaceAll(' ', '_')}`; a.file = m[3]; }
  }
  return e;
}

const quote = c => c.replace(/[\\^$.*+?()[\]{}|\/-]/g, '\\$&');
function glob(text) {
  let re = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\\' && '*?\\'.includes(text[i + 1] || ' ')) re += quote(text[++i]);
    else re += c === '*' ? '.*' : c === '?' ? '.' : quote(c);
  }
  return new RegExp(`^(?:${re})$`, 'is');
}
function field(key, value) {
  const [name, how] = key.split('|');
  const tests = [].concat(value).map(v => how === 're' ? new RegExp(v)
    : glob((how === 'contains' || how === 'endswith' ? '*' : '') + v + (how === 'contains' || how === 'startswith' ? '*' : '')));
  return f => f[name] != null && tests.some(t => t.test(f[name]));
}
function selection(map) {
  const all = Object.entries(map).map(([k, v]) => field(k, v));
  return f => all.every(p => p(f));
}
/** Supports and, or, not, brackets and "1 of x*": all that the shipped rules use. */
function condition(text, names) {
  const tokens = text.match(/1 of \S+|[()]|[^\s()]+/g);
  let i = 0;
  const or = () => { let l = and(); while (tokens[i] === 'or') { i++; const a = l, b = and(); l = s => a(s) || b(s); } return l; };
  const and = () => { let l = not(); while (tokens[i] === 'and') { i++; const a = l, b = not(); l = s => a(s) && b(s); } return l; };
  const not = () => { if (tokens[i] === 'not') { i++; const a = not(); return s => !a(s); } return atom(); };
  const atom = () => {
    const t = tokens[i++];
    if (t === '(') { const e = or(); i++; return e; }
    if (t.startsWith('1 of ')) { const p = glob(t.slice(5)), some = names.filter(n => p.test(n)); return s => some.some(n => s[n]); }
    if (!names.includes(t)) throw new Error(`unknown selection ${t}`);
    return s => s[t];
  };
  const e = or();
  if (i < tokens.length) throw new Error(`unexpected ${tokens[i]}`);
  return e;
}

const SPAN = { m: MIN, h: 60 * MIN };
export function load(files) {
  const base = {}, rules = [];
  for (const { file, docs } of files) for (const d of docs) {
    if (d.correlation) {
      const c = d.correlation, span = parseInt(c.timespan) * SPAN[c.timespan.at(-1)];
      rules.push({ ...base[c.rules[0]], ...head(d, file), by: d.incident_by,
        limit: { need: c.condition.gte, span, text: c.timespan, group: c['group-by'], distinct: c.condition.field } });
      continue;
    }
    const { condition: cond, ...sel } = d.detection;
    const parts = Object.entries(sel).map(([n, s]) => [n, selection(s)]);
    const pass = condition(cond, parts.map(p => p[0]));
    const service = d.logsource.service;
    const test = f => {
      const s = {};
      if (service && f.service !== service) return { hit: false, clauses: [] };
      for (const [n, p] of parts) s[n] = p(f);
      return { hit: !!pass(s), clauses: Object.keys(s).filter(n => s[n]) };
    };
    if (d.name) base[d.name] = { test }; // only counted by a correlation
    else rules.push({ ...head(d, file), test, by: d.incident_by });
  }
  return rules;
}
const head = (d, file) => ({ id: d.id, title: d.title, level: d.level, file, group: d.incident_group || d.id,
  technique: d.tags.find(t => /^attack\.t\d/.test(t)).slice(7).toUpperCase() });

export class Engine {
  constructor(rules) { this.rules = rules; this.windows = new Map(); this.incidents = []; }

  /** Returns one row per rule: what matched, how far a counter is, and the incident an alert went to. */
  process(e) {
    const f = { ...e.attributes, host: e.host, source: e.source, service: e.service, action: e.action, user: e.user, message: e.message };
    const values = names => names.map(n => `${n}=${f[n]}`).join(', ');
    return this.rules.map(rule => {
      const { hit, clauses } = rule.test(f), row = { rule, hit, clauses };
      if (!hit) return row;
      const l = rule.limit;
      let count = e.count;
      if (l) {
        row.group = values(l.group);
        const key = `${rule.id}|${row.group}`, value = l.distinct && f[l.distinct];
        let w = this.windows.get(key) || [];
        if (w.some(x => x.id === e.id)) return row;
        if (value) w = w.filter(x => x.value !== value);
        w.push({ id: e.id, time: e.time, count: e.count, value });
        const newest = Math.max(...w.map(x => x.time));
        w = w.filter(x => x.time >= newest - l.span);
        count = l.distinct ? w.length : w.reduce((n, x) => n + x.count, 0);
        row.count = count;
        this.windows.set(key, count >= l.need ? [] : w); // start again, so a long attack gives one alert per threshold
        if (count < l.need) return row;
      }
      row.alert = true;
      this.#save(row, e, values(rule.by), count);
      return row;
    });
  }

  #save(row, e, subject, count) {
    const { rule } = row, key = `${rule.group}|${e.host}|${subject}`, gap = Math.max(30 * MIN, rule.limit?.span || 0);
    let i = this.incidents.find(x => x.key === key && e.time >= x.first - gap && e.time <= x.last + gap);
    row.joined = !!i;
    if (!i) this.incidents.unshift(i = { id: this.incidents.length + 1, key, title: rule.title, level: rule.level, technique: rule.technique,
      subject: subject || `host=${e.host}`, first: e.time, last: e.time, alerts: 0, matches: 0 });
    i.alerts++; i.matches += count; i.last = Math.max(i.last, e.time);
    row.incident = i.id;
  }
}
