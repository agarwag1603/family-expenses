import { COLOURS, KINDS, LEGACY } from './config'

export const money = v => (v < -0.004 ? '-' : '') + 'S$' + Math.abs(v).toLocaleString('en-SG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const nice = (s, o = { day: 'numeric', month: 'short', year: 'numeric' }) => toDate(s).toLocaleDateString('en-GB', o)
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d) }
export const addMonths = (s, n) => {
  const d = toDate(s), t = new Date(d.getFullYear(), d.getMonth() + n, 1)
  t.setDate(Math.min(d.getDate(), new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()))
  return iso(t)
}
export const sum = rows => rows.reduce((t, r) => t + r.amount, 0)
export const groupBy = (rows, key) => rows.reduce((o, r) => { const k = key(r); o[k] = (o[k] || 0) + r.amount; return o }, {})

export function preset(name) {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth(), r = (a, b) => [iso(a), iso(b)]
  return {
    'This month': r(new Date(y, m, 1), new Date(y, m + 1, 0)),
    'Last month': r(new Date(y, m - 1, 1), new Date(y, m, 0)),
    'Last 3 months': r(new Date(y, m - 2, 1), new Date(y, m + 1, 0)),
    'This year': r(new Date(y, 0, 1), new Date(y, 11, 31)),
    'Last 12 months': r(new Date(y, m - 11, 1), new Date(y, m + 1, 0)),
  }[name]
}

const splitCategory = c => c.includes(' > ') ? c.split(' > ') : LEGACY[c] || ['Other', c]

/** Turn API records into one shape, filtered by date range and person. */
export function select(data, kind, range, person) {
  const k = KINDS[kind]
  return data[kind].map(raw => {
    const row = { id: raw.id, raw, amount: +raw.amount, date: raw[k.date], uid: raw[k.user], description: raw.description || '' }
    if (kind === 'expense') {
      [row.group, row.sub] = splitCategory(raw.category)
      if (!COLOURS[row.group]) { row.sub = raw.category; row.group = 'Other' }
    } else row.group = raw[k.field]
    return row
  }).filter(r => (!range || (r.date >= range[0] && r.date <= range[1])) && (!person || r.uid === person))
}

export function limitFor(monthly, from, to) {
  let total = 0
  for (let d = toDate(from); d <= toDate(to); d.setDate(d.getDate() + 1))
    total += monthly / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  return total
}

export function limitList(data, budgets, range) {
  const spent = groupBy(select(data, 'expense', range, 0), r => r.group)
  const all = Object.values(spent).reduce((a, b) => a + b, 0)
  return ['Total', ...Object.keys(COLOURS)].filter(c => budgets[c]).map(c => {
    const s = c === 'Total' ? all : spent[c] || 0, limit = limitFor(budgets[c], ...range)
    return { name: c, spent: s, limit, used: s / limit }
  })
}
