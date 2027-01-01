import { useState } from 'react'
import Chart, { Donut, tooltip, css } from './Chart'
import LimitBar from './LimitBar'
import { CATEGORIES, COLOURS } from './config'
import { money, nice, select, sum, groupBy, addDays, toDate, limitList } from './utils'

export default function Overview({ data, budgets, range, person, users, me, onMembers, nameOf, go, loans = [] }) {
  const [drill, setDrill] = useState(null)
  const [e, i, v] = ['expense', 'income', 'investment'].map(k => select(data, k, range, person))
  const [a, b] = range, span = Math.round((toDate(b) - toDate(a)) / 864e5) + 1, previous = [addDays(a, -span), addDays(a, -1)]
  const inc = sum(i), out = sum(e), inv = sum(v), left = inc - out - inv
  const delta = (now, kind) => {
    const then = sum(select(data, kind, previous, person))
    return then ? `${now >= then ? '▲' : '▼'} ${Math.abs((now - then) / then * 100).toFixed(0)}% vs previous ${span} days` : 'No earlier data'
  }
  const kpis = [
    ['Income', money(inc), delta(inc, 'income'), '--in', 'income'],
    ['Spending', money(out), delta(out, 'expense'), '--out', 'expense'],
    ['Invested', money(inv), delta(inv, 'investment'), '--inv', 'investment'],
    ['Cash left over', money(left), 'After spending and investing', '--brand'],
    ['Savings rate', inc ? Math.round((inc - out) / inc * 100) + '%' : 'n/a', 'Share of income not spent', '--warn'],
  ]
  const openLoans = loans.filter(l => (!person || l.user_id === person)).map(l => {
    const repaid = l.repayments.reduce((total, r) => total + Number(r.amount), 0)
    return { ...l, outstanding: Math.max(0, Number(l.amount) - repaid) }
  }).filter(l => l.outstanding > 0.005)
  const owedToYou = openLoans.filter(l => l.direction === 'lent').reduce((t, l) => t + l.outstanding, 0)
  const youOwe = openLoans.filter(l => l.direction === 'borrowed').reduce((t, l) => t + l.outstanding, 0)
  const netLoans = owedToYou - youOwe
  const limits = limitList(data, budgets, range), over = limits.filter(l => l.spent > l.limit + 0.005)
  const paid = groupBy(e, r => nameOf(r.uid))

  const nodes = new Map(), links = []
  const node = (name, color) => nodes.set(name, { name, itemStyle: { color } })
  const link = (source, target, value) => value > 0.005 && links.push({ source, target, value: +value.toFixed(2) })
  node('Household', '#4b45e8')
  Object.entries(groupBy(i, r => nameOf(r.uid) + ' income')).forEach(([n, x]) => { node(n, '#0f9f74'); link(n, 'Household', x) })
  if (left < -0.005) { node('From savings', '#e8950f'); link('From savings', 'Household', -left) }
  Object.entries(groupBy(e, r => r.group)).sort((x, y) => y[1] - x[1]).forEach(([n, x]) => { node(n, COLOURS[n]); link('Household', n, x) })
  if (inv) { node('Invested', '#2583ea'); link('Household', 'Invested', inv) }
  if (left > 0.005) { node('Left over', '#0f9f74'); link('Household', 'Left over', left) }

  return (
    <>
      {over.length > 0 && <div className="alert">Household over limit: {over.map(l => l.name === 'Total' ? 'all spending' : l.name).join(', ')}</div>}
      <div className="kpis">
        {kpis.map(([name, value, note, colour, page]) => (
          <div key={name} className="card kpi" style={{ '--c': `var(${colour})`, cursor: page ? 'pointer' : 'default' }} onClick={() => page && go(page)}>
            <small><i />{name}</small><b>{value}</b><span>{note}</span>
          </div>
        ))}
      </div>
      <div className="grid">
        <section className="card s6">
          <div className="head">
            <div><h2>Lending &amp; borrowing</h2><p className="sub">Current outstanding balances{person ? ' for the selected household member' : ' across the household'}</p></div>
            <button className="btn" onClick={() => go('loans')}>Manage records</button>
          </div>
          <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', marginBottom: 0 }}>
            {[['Others owe you', money(owedToYou), '--in'], ['You owe others', money(youOwe), '--out'], ['Net position', money(netLoans), '--brand']].map(([label, value, colour]) => (
              <div className="kpi" key={label} style={{ '--c': `var(${colour})` }}><small><i />{label}</small><b>{value}</b></div>
            ))}
          </div>
          <p className="sub" style={{ marginTop: 8 }}>{openLoans.length} outstanding record(s)</p>
        </section>
        <section className="card s6">
          <h2>Where the money goes</h2><p className="sub">Income on the left, where it ended up on the right. Click a category to open it.</p>
          {links.length ? <Chart height={440} minWidth={640} onClick={p => CATEGORIES[p.name] && setDrill(p.name)} option={{
            tooltip: { ...tooltip, trigger: 'item' },
            series: [{ type: 'sankey', left: 5, right: 130, top: 10, bottom: 10, nodeGap: 13, draggable: false, emphasis: { focus: 'adjacency' },
              lineStyle: { color: 'gradient', opacity: 0.28, curveness: 0.5 }, label: { color: css('--ink'), fontWeight: 600 },
              itemStyle: { borderRadius: 4 }, data: [...nodes.values()], links }],
          }} /> : <p className="sub">Nothing recorded for these dates.</p>}
        </section>
        <section className="card s3">
          <h2>{drill ? `${drill} breakdown` : 'Spending by category'}</h2>
          <p className="sub">{drill ? <button className="btn" onClick={() => setDrill(null)}>‹ All categories</button> : 'Click a slice for its subcategories.'}</p>
          {drill
            ? <Donut key={drill} data={groupBy(e.filter(r => r.group === drill), r => r.sub)} onClick={() => go('expense', drill)} />
            : <Donut key="all" data={groupBy(e, r => r.group)} colours={COLOURS} onClick={p => setDrill(p.name)} />}
        </section>
        <section className="card s3">
          <h2>Limits</h2><p className="sub">Household limits for the selected dates</p>
          {limits.length ? limits.slice(0, 5).map(l => <LimitBar key={l.name} limit={l} />) : <p>No limits yet.</p>}
          <button className="btn" onClick={() => go('limits')}>Manage limits</button>
        </section>
        <section className="card s2"><h2>Who paid</h2><p className="sub">Spending by person</p><Donut data={paid} /></section>
        <section className="card s2"><h2>Income</h2><p className="sub">By person and source</p><Donut data={groupBy(i, r => `${nameOf(r.uid)}, ${r.group}`)} /></section>
        <section className="card s2"><h2>Investments</h2><p className="sub">What you put in</p><Donut data={groupBy(v, r => r.group)} /></section>
        <section className="card s6">
          <div className="head">
            <div><h2>Members</h2><p className="sub">Who is in this household</p></div>
            <button className="btn" onClick={onMembers}>{me.can_manage ? 'Add or manage users' : 'View members'}</button>
          </div>
          {users.map(u => (
            <div className="row" key={u.id}>
              <div>{u.name}<small>{u.email || 'No sign-in'}</small></div>
              <span>{u.is_owner ? 'Owner' : u.is_coowner ? 'Co-owner' : 'Member'}</span>
            </div>
          ))}
        </section>
        <section className="card s6">
          <h2>Latest expenses</h2>
          {e.length ? [...e].sort((x, y) => y.date.localeCompare(x.date) || y.id - x.id).slice(0, 6).map(r => (
            <div className="row" key={r.id}><div>{r.description || r.sub}<small>{nice(r.date)} · {r.group} · {nameOf(r.uid)}</small></div><span className="num">{money(r.amount)}</span></div>
          )) : <p className="sub">No expenses for these dates. Add one with the button at the top.</p>}
        </section>
      </div>
    </>
  )
}
