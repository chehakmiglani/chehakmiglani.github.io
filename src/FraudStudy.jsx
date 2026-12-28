import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from './router.jsx'
import { Arrow } from './Chrome.jsx'
import { useLang } from './i18n.jsx'
import { text, links, runs, code, gain } from './fraudStudy.data.js'
import './fraudStudy.css'

const fmt = n => n.toLocaleString('en-US')

function RunChart({ data, marks, labels, alt }) {
  const box = useRef(null)
  const [w, setW] = useState(1000)
  const [at, setAt] = useState(null)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width))))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [])
  const pts = useMemo(() => {
    let a = 0, d = 0
    return [[0, 0, 0], ...data.map(([x, y], i) => [i + 1, (a += x), (d += y)])]
  }, [data])
  const small = w < 600
  const H = small ? 290 : 380, L = 44, R = 10, B = 44
  const T = small ? 14 + marks.length * 17 : 30
  const end = pts.at(-1)[0], top = Math.ceil(pts.at(-1)[1] / 20000) * 20000
  const X = s => L + (s / end) * (w - L - R)
  const Y = v => H - B - (v / top) * (H - T - B)
  const path = k => 'M' + pts.map(p => `${X(p[0]).toFixed(1)} ${Y(p[k]).toFixed(1)}`).join('L')
  const move = e => {
    const r = e.currentTarget.getBoundingClientRect()
    setAt(Math.max(0, Math.min(end, Math.round(((e.clientX - r.left - L) / (w - L - R)) * end))))
  }
  const keys = e => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (by) { e.preventDefault(); setAt(v => Math.max(0, Math.min(end, (v ?? 0) + by))) }
  }
  const p = at === null ? null : pts[at]
  return (
    <>
      <div className="fs-key"><span className="r">{labels.received}</span><span className="d">{labels.decided}</span></div>
      <div className="fs-plot" ref={box}>
        <svg width={w} height={H} role="img" aria-label={alt} tabIndex={0}
          onPointerMove={move} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onKeyDown={keys}>
          {Array.from({ length: top / 20000 + 1 }, (_, i) => i * 20000).map(v => (
            <g key={v}>
              <line x1={L} x2={w - R} y1={Y(v)} y2={Y(v)} className={v ? 'grid' : 'base'} />
              <text x={L - 9} y={Y(v) + 4} textAnchor="end">{v ? `${v / 1000}k` : 0}</text>
            </g>
          ))}
          {Array.from({ length: Math.floor(end / 10) + 1 }, (_, i) => i * 10).map(s => (
            <text key={s} x={X(s)} y={H - B + 19} textAnchor="middle">{s}</text>
          ))}
          <text x={w - R} y={H - 4} textAnchor="end">{labels.axis}</text>
          {marks.map(([s, name], i) => {
            const y = small ? 13 + i * 17 : T - 10
            return (
              <g key={name}>
                <line x1={X(s)} x2={X(s)} y1={y + 5} y2={H - B} className="kill" />
                <text x={X(s)} y={y} textAnchor="middle" className="mark">{name}</text>
              </g>
            )
          })}
          <path d={path(1)} className="line r" />
          <path d={path(2)} className="line d" />
          {p && <line x1={X(p[0])} x2={X(p[0])} y1={T} y2={H - B} className="hair" />}
          {p && [1, 2].map(k => <circle key={k} cx={X(p[0])} cy={Y(p[k])} r="4.5" className={k === 1 ? 'r' : 'd'} />)}
        </svg>
        {p && (
          <div className="fs-tip" style={X(p[0]) > w / 2 ? { right: w - X(p[0]) + 12 } : { left: X(p[0]) + 12 }}>
            <span>{labels.second} {p[0]}</span>
            <span>{labels.received} <b>{fmt(p[1])}</b></span>
            <span>{labels.decided} <b>{fmt(p[2])}</b></span>
            <span>{labels.waiting} <b>{fmt(p[1] - p[2])}</b></span>
          </div>
        )}
      </div>
      <details className="fs-data">
        <summary>{labels.table}</summary>
        <div tabIndex={0}>
          <Table head={[labels.second, labels.received, labels.decided, labels.waiting]} nums={[0, 1, 2, 3]}
            rows={pts.map(q => [q[0], fmt(q[1]), fmt(q[2]), fmt(q[1] - q[2])])} />
        </div>
      </details>
    </>
  )
}

function Table({ head, rows, nums = [], stack }) {
  return (
    <div className={stack ? 'fs-table stack' : 'fs-table'}>
      <table>
        <thead><tr>{head.map((h, i) => <th key={i} scope="col" className={nums.includes(i) ? 'n' : undefined}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j} data-h={head[j]} className={nums.includes(j) ? 'n' : undefined}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Figure({ id, f, data, labels }) {
  return (
    <figure className="fs-fig" id={id}>
      <figcaption><h2>{f.title}</h2><p>{f.note}</p></figcaption>
      <RunChart data={data} marks={f.marks} labels={labels} alt={f.alt} />
    </figure>
  )
}

// Component names stay in English in both languages, as they do in the code.
function Box({ x, y, w, h, name, note, right }) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} />
      <text x={x + 18} y={y + 30} className="t">{name}</text>
      {note && <text x={right ? x + w - 18 : x + 18} y={right ? y + 30 : y + 54} textAnchor={right ? 'end' : 'start'}>{note}</text>}
    </>
  )
}

function Service({ x, y, w, steps, copies }) {
  return (
    <>
      <Box x={x} y={y} w={w} h={256} name="decision-service" note={copies} right />
      {steps.map((s, i) => (
        <g key={s}>
          <line x1={x} x2={x + w} y1={y + 45 + i * 42} y2={y + 45 + i * 42} className="sep" />
          <text x={x + 18} y={y + 71 + i * 42} className="num">{i + 1}</text>
          <text x={x + 44} y={y + 71 + i * 42} className="s">{s}</text>
        </g>
      ))}
    </>
  )
}

function Postgres({ x, y, w, labels }) {
  return (
    <>
      <Box x={x} y={y} w={w} h={136} name="PostgreSQL" note={labels.same} right />
      <line x1={x} x2={x + w} y1={y + 45} y2={y + 45} className="sep" />
      <text x={x + 18} y={y + 71} className="c">decisions</text>
      <text x={x + w - 18} y={y + 71} textAnchor="end">{labels.key}</text>
      <line x1={x} x2={x + w} y1={y + 90} y2={y + 90} className="sep" />
      <text x={x + 18} y={y + 118} className="c">outbox</text>
    </>
  )
}

function Diagram({ steps, labels, alt }) {
  return (
    <div className="fs-diagram">
      <svg className="wide" viewBox="0 0 1080 372" role="img" aria-label={alt}>
        <defs>
          <marker id="fs-head" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" /></marker>
        </defs>
        <Box x={1} y={98} w={222} h={74} name="Kafka: payments" note={labels.partitions} />
        <Service x={330} y={17} w={340} steps={steps} copies={labels.copies} />
        <Box x={790} y={17} w={289} h={74} name="Redis" note={labels.history} />
        <Postgres x={790} y={137} w={289} labels={labels} />
        <Box x={790} y={323} w={289} h={48} name="Kafka: decisions" />
        <path d="M223 135H328" className="a" />
        <path d="M672 124H730V54H788" className="a both" />
        <path d="M670 208H788" className="a" />
        <path d="M330 250H112V174" className="a" />
        <text x="222" y="270" textAnchor="middle">{labels.offset}</text>
        <path d="M934 273V321" className="a" />
        <text x="922" y="303" textAnchor="end">{labels.relay}</text>
      </svg>
      <svg className="tall" viewBox="0 0 360 742" role="img" aria-label={alt}>
        <defs>
          <marker id="fs-head-s" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" /></marker>
        </defs>
        <Box x={30} y={1} w={300} h={74} name="Kafka: payments" note={labels.partitions} />
        <Service x={30} y={125} w={300} steps={steps} copies={labels.copies} />
        <Box x={30} y={415} w={300} h={74} name="Redis" note={labels.history} />
        <Postgres x={30} y={513} w={300} labels={labels} />
        <Box x={30} y={693} w={300} h={48} name="Kafka: decisions" />
        <path d="M90 75V123" className="a" />
        <path d="M330 358H350V38H332" className="a" />
        <text x="342" y="104" textAnchor="end">{labels.offset}</text>
        <path d="M28 232H16V452H28" className="a both" />
        <path d="M30 316H5V581H28" className="a" />
        <path d="M90 649V691" className="a" />
        <text x="102" y="676">{labels.relay}</text>
      </svg>
    </div>
  )
}

const TOKENS = /('[^']*')|\b(with|as|insert|into|values|on|conflict|do|nothing|returning|select|from|local|for|if|then|end|var|new|return|boolean|true)\b/g

function Code({ c, label }) {
  const out = []
  let at = 0
  for (const m of c.text.matchAll(TOKENS)) {
    out.push(c.text.slice(at, m.index), <span key={m.index} className={m[1] ? 'str' : 'kw'}>{m[0]}</span>)
    at = m.index + m[0].length
  }
  return (
    <div className="fs-code">
      <p>{label} <a href={c.href} target="_blank" rel="noreferrer">{c.file}</a></p>
      <pre tabIndex={0}><code>{out}{c.text.slice(at)}</code></pre>
    </div>
  )
}

function Part({ id, x, children }) {
  const p = x.parts[id], c = code[id]
  const file = <a href={c.href} target="_blank" rel="noreferrer">{c.file}</a>
  return (
    <section id={id}>
      <h2>{p.title}</h2>
      <p>{p.text}{!c.text && <> {file}</>}</p>
      {c.text && <Code c={c} label={x.parts.source} />}
      <div className="fs-spec"><Table head={p.head ?? x.parts.head} rows={p.rows} stack /></div>
      {children}
    </section>
  )
}

function Gain({ m }) {
  return (
    <>
      <h3>{m.gainTitle}</h3>
      <table className="fs-gain">
        <thead><tr>{m.gainHead.map((h, i) => <th key={h} scope="col" colSpan={i + 1}>{h}</th>)}</tr></thead>
        <tbody>
          {gain.map(([k, v]) => (
            <tr key={k}>
              <td>{k === 'history' ? m.history : <code>{k}</code>}</td>
              <td><i style={{ width: `${(v / gain[0][1]) * 100}%` }} /></td>
              <td className="n">{v}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

const IDS = ['outage', 'path', 'fail', 'kafka', 'redis', 'postgres', 'model', 'kubernetes', 'infra', 'bugs', 'tests', 'detect', 'limits']

function Contents({ labels }) {
  const [on, setOn] = useState(IDS[0])
  useEffect(() => {
    const pick = () => {
      const past = IDS.filter(id => document.getElementById(id)?.getBoundingClientRect().top < 160)
      setOn(past.at(-1) ?? IDS[0])
    }
    pick()
    window.addEventListener('scroll', pick, { passive: true })
    return () => window.removeEventListener('scroll', pick)
  }, [])
  const jump = (e, id) => {
    e.preventDefault()
    document.getElementById(id).scrollIntoView()
  }
  return (
    <nav className="fs-toc" aria-label={labels.label}>
      <p>{labels.label}</p>
      {IDS.map(id => <a key={id} href={`#${id}`} onClick={e => jump(e, id)} aria-current={on === id ? 'true' : undefined}>{labels[id]}</a>)}
    </nav>
  )
}

export default function FraudStudy({ next }) {
  const { t, lang } = useLang()
  const x = text[lang]
  // This page has its own plain look; the class restyles the shared header and footer while it is open.
  useLayoutEffect(() => {
    document.body.classList.add('report')
    return () => document.body.classList.remove('report')
  }, [])
  return (
    <article className="fs">
      <Link to="/#work" className="fs-back"><Arrow dir="w" /> {t.allProjects}</Link>
      <header>
        <div>
          <h1>{x.title}</h1>
          <p className="fs-lede">{x.lede}</p>
          <p className="fs-links">
            {['repo', 'results', 'demo'].map(k => <a key={k} href={links[k]} target="_blank" rel="noreferrer">{x.linkText[k]}</a>)}
          </p>
        </div>
        <dl className="fs-facts">{x.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </header>

      <div className="fs-body">
        <Contents labels={x.toc} />
        <div>
          <Figure id="outage" f={x.fig1} data={runs.service} labels={x.chart} />

          <section id="path">
            <h2>{x.path.title}</h2>
            <p>{x.path.text}</p>
            <Diagram steps={x.path.steps} labels={x.path.labels} alt={x.path.alt} />
          </section>

          <section id="fail">
            <h2>{x.fail.title}</h2>
            <Table head={x.fail.head} rows={x.fail.rows} stack />
          </section>

          <Part id="kafka" x={x} />
          <Part id="redis" x={x} />
          <Part id="postgres" x={x} />
          <Part id="model" x={x}>
            <Gain m={x.parts.model} />
            {x.parts.model.paras.map(p => <p key={p}>{p}</p>)}
          </Part>
          <Part id="kubernetes" x={x} />

          <Figure id="infra" f={x.fig2} data={runs.infra} labels={x.chart} />

          <section id="bugs">
            <h2>{x.bugs.title}</h2>
            <Table head={x.bugs.head} rows={x.bugs.rows} nums={[3, 4]} stack />
            <p>{x.bugs.extra}</p>
          </section>

          <section id="tests">
            <h2>{x.tests.title}</h2>
            <Table head={x.tests.head} rows={x.tests.rows} nums={[1, 2, 3, 4]} stack />
            <p>{x.tests.note} <a href={links.reports} target="_blank" rel="noreferrer">{x.tests.link}</a></p>
          </section>

          <section id="detect">
            <h2>{x.detect.title}</h2>
            <Table head={x.detect.head} rows={x.detect.rows} nums={[1, 2]} />
            {x.detect.paras.map(p => <p key={p}>{p}</p>)}
          </section>

          <section id="limits">
            <h2>{x.limits.title}</h2>
            <ul className="fs-limits">{x.limits.items.map(l => <li key={l}>{l}</li>)}</ul>
            <p className="fs-credit">{x.credit}</p>
          </section>
        </div>
      </div>

      <Link to={`/work/${next.slug}`} className="fs-next"><span>{t.nextProject}</span><b>{next.name}</b><Arrow dir="e" /></Link>
    </article>
  )
}
