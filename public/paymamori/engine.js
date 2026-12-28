// The scoring half of the PayMamori service, ported from Java. Same model, same 16 inputs, same rules, same limits.
// Money is in cents (one hundredth of a unit), as in the service.
const f = Math.fround
const MANY = 4

export function inputs(p, sent = {}, received = {}) {
  const w = h => ({ count1h: 0, cents1h: 0, count24h: 0, cents24h: 0, ...h })
  const o = w(sent), d = w(received), money = c => f(c / 100)
  return [
    money(p.amount), p.type === 'TRANSFER' ? 1 : 0, p.type === 'CASH_OUT' ? 1 : 0, money(p.from), money(p.to), money(p.from - p.amount),
    share(p), p.merchant ? 1 : 0, p.hour,
    o.count1h, money(o.cents1h), o.count24h, d.count1h, money(d.cents1h), d.count24h, money(d.cents24h),
  ]
}

export const share = p => (p.from > 0 ? f(Math.min(p.amount / p.from, 1000)) : -1)

export function score(model, x) {
  let margin = Math.log(model.base / (1 - model.base))
  const effect = new Array(x.length).fill(0)
  for (const [left, right, feature, limit, mean] of model.trees) {
    let i = 0
    while (left[i] >= 0) {
      const j = x[feature[i]] < f(limit[i]) ? left[i] : right[i]
      effect[feature[i]] += mean[j] - mean[i]
      i = j
    }
    margin += f(limit[i])
  }
  return { score: f(1 / (1 + Math.exp(-margin))), effect }
}

export function decide(model, p, sent, received, historyAvailable = true) {
  const x = inputs(p, sent, received), s = score(model, x)
  const outgoing = p.type === 'TRANSFER' || p.type === 'CASH_OUT', part = share(p), rules = []
  if (outgoing && part >= f(0.99) && part <= 1) rules.push('ACCOUNT_EMPTIED')
  if (outgoing && x[9] >= MANY) rules.push('MANY_TRANSFERS')
  const block = s.score >= f(model.block) || rules.length >= 2
  const review = rules.length > 0 || s.score >= f(model.review) || !historyAvailable
  const top = s.effect.map((e, i) => [model.features[i], e]).filter(([, e]) => e > 0).sort((a, b) => b[1] - a[1]).slice(0, 3)
  return { decision: block ? 'BLOCK' : review ? 'REVIEW' : 'APPROVE', score: s.score, rules, top, historyAvailable }
}
