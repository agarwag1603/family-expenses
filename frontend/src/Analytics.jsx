import Chart, { tooltip, axis, css } from './Chart'
import { COLOURS } from './config'
import { money, nice, iso, toDate, addDays, select, sum, groupBy, limitFor } from './utils'

const SERIES = [['Income', 'income', '#0f9f74'], ['Spending', 'expense', '#ec4d68'], ['Invested', 'investment', '#2583ea']]
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export default function Analytics({ data, budgets, range, person, openDay }) {
  const e = select(data, 'expense', range, person), [a, b] = range, days = []
  for (let d = a; d <= b; d = addDays(d, 1)) days.push(d)
  const amounts = e.map(r => r.amount).sort((x, y) => x - y), n = amounts.length
  const median = n ? (amounts[(n - 1) >> 1] + amounts[n >> 1]) / 2 : 0
  const stats = [['Typical expense (median)', median], ['Average expense', n ? sum(e) / n : 0], ['Largest expense', amounts[n - 1] || 0], ['Spending per day', sum(e) / days.length]]

  const base = { tooltip: { ...tooltip, trigger: 'axis' }, legend: { top: 0, textStyle: { color: css('--mute') } },
    grid: { left: 60, right: 20, top: 40, bottom: 30 }, yAxis: { type: 'value', ...axis() } }
  const running = SERIES.map(([name, kind, color]) => {
    const daily = groupBy(select(data, kind, range, person), r => r.date)
    let t = 0
    return { name, type: 'line', smooth: true, showSymbol: false, color, areaStyle: { opacity: 0.08 }, data: days.map(d => +(t += daily[d] || 0).toFixed(2)) }
  })
  if (budgets.Total && !person) {
    let t = 0
    running.push({ name: 'Limit', type: 'line', showSymbol: false, color: '#8b90a8', lineStyle: { type: 'dashed' }, data: days.map(d => +(t += limitFor(budgets.Total, d, d)).toFixed(2)) })
  }
  const end = toDate(b)
  const months = Array.from({ length: 12 }, (_, i) => iso(new Date(end.getFullYear(), end.getMonth() - 11 + i, 1)).slice(0, 7))
  const yearly = SERIES.map(([name, kind, color]) => {
    const m = groupBy(select(data, kind, null, person), r => r.date.slice(0, 7))
    return { name, type: 'line', smooth: true, symbolSize: 8, color, data: months.map(x => +(m[x] || 0).toFixed(2)) }
  })
  const daily = groupBy(e, r => r.date), sorted = Object.values(daily).sort((x, y) => x - y)
  const yearBefore = addDays(b, -364)
  const weekday = groupBy(e, r => WEEK[(toDate(r.date).getDay() + 6) % 7])
  const groups = Object.keys(groupBy(e, r => r.group))
  const quantile = (s, p) => { const i = (s.length - 1) * p, l = Math.floor(i); return s[l] + (s[Math.ceil(i)] - s[l]) * (i - l) }

  return (
    <>
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
        {stats.map(([name, v]) => <div className="card kpi" key={name}><small>{name}</small><b>{money(v)}</b></div>)}
      </div>
      <div className="grid">
        <section className="card s6"><h2>Running total for the selected dates</h2><p className="sub">Drag the slider to zoom</p>
          <Chart height={340} option={{ ...base, grid: { ...base.grid, bottom: 70 }, dataZoom: [{ type: 'slider', height: 22, bottom: 10 }],
            xAxis: { type: 'category', data: days.map(d => nice(d, { day: 'numeric', month: 'short' })), ...axis() }, series: running }} />
        </section>
        <section className="card s6"><h2>12 months to {nice(b, { month: 'long', year: 'numeric' })}</h2><p className="sub">Income, spending and investing</p>
          <Chart option={{ ...base, xAxis: { type: 'category', data: months.map(m => nice(m + '-01', { month: 'short', year: '2-digit' })), ...axis() }, series: yearly }} />
        </section>
        <section className="card s6"><h2>Spending calendar</h2><p className="sub">Click a day to see its expenses</p>
          <Chart height={220} minWidth={720} onClick={p => openDay(p.value[0])} option={{
            tooltip: { ...tooltip, formatter: p => `${nice(p.value[0])}: ${money(p.value[1])}` },
            visualMap: { show: false, min: 0, max: sorted[Math.floor(sorted.length * 0.9)] || 100, inRange: { color: ['#dcdbfb', '#4b45e8'] } },
            calendar: { range: days.length < 150 || a < yearBefore ? [yearBefore, b] : [a, b], top: 30, left: 40, right: 10, cellSize: ['auto', 24],
              splitLine: { show: false }, itemStyle: { color: 'transparent', borderColor: css('--line') },
              dayLabel: { firstDay: 1, color: css('--mute') }, monthLabel: { color: css('--mute') }, yearLabel: { show: false } },
            series: [{ type: 'heatmap', coordinateSystem: 'calendar', data: Object.entries(daily).map(([d, v]) => [d, +v.toFixed(2)]) }],
          }} />
        </section>
        <section className="card s3"><h2>By weekday</h2><p className="sub">Total spent</p>
          <Chart option={{ tooltip, grid: base.grid, xAxis: { type: 'category', data: WEEK, ...axis() }, yAxis: base.yAxis,
            series: [{ type: 'bar', data: WEEK.map(d => +(weekday[d] || 0).toFixed(2)), itemStyle: { color: '#4b45e8', borderRadius: [7, 7, 0, 0] } }] }} />
        </section>
        <section className="card s3"><h2>Spread of expense sizes</h2><p className="sub">Lowest, quartiles and highest by category</p>
          <Chart option={{
            tooltip: { ...tooltip, trigger: 'item', formatter: p => `${p.name}<br>Lowest ${money(p.value[1])}<br>Median ${money(p.value[3])}<br>Highest ${money(p.value[5])}` },
            grid: { left: 80, right: 20, top: 10, bottom: 30 }, xAxis: { type: 'value', ...axis() }, yAxis: { type: 'category', data: groups, ...axis() },
            series: [{ type: 'boxplot', data: groups.map(g => {
              const s = e.filter(r => r.group === g).map(r => r.amount).sort((x, y) => x - y)
              return { value: [0, 0.25, 0.5, 0.75, 1].map(p => quantile(s, p)), itemStyle: { color: COLOURS[g] + '33', borderColor: COLOURS[g] } }
            }) }],
          }} />
        </section>
        <section className="card s6"><h2>Every subcategory</h2><p className="sub">Bigger block means more spent</p>
          <Chart height={340} option={{ tooltip, series: [{ type: 'treemap', roam: false, breadcrumb: { show: false }, left: 0, right: 0, top: 0, bottom: 0,
            itemStyle: { gapWidth: 3, borderRadius: 8 }, label: { formatter: '{b}' },
            data: groups.map(g => ({ name: g, itemStyle: { color: COLOURS[g] }, children: Object.entries(groupBy(e.filter(r => r.group === g), r => r.sub))
              .map(([name, value]) => ({ name, value: +value.toFixed(2), itemStyle: { color: COLOURS[g] } })) })) }] }} />
        </section>
      </div>
    </>
  )
}
