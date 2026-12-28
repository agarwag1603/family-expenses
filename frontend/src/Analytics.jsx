// import Chart, { tooltip, axis, css } from './Chart'
// import { COLOURS } from './config'
// import { money, nice, iso, toDate, addDays, select, sum, groupBy, limitFor } from './utils'

// const SERIES = [['Income', 'income', '#0f9f74'], ['Spending', 'expense', '#ec4d68'], ['Invested', 'investment', '#2583ea']]
// const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// export default function Analytics({ data, budgets, range, person, openDay }) {
//   const e = select(data, 'expense', range, person), [a, b] = range, days = []
//   for (let d = a; d <= b; d = addDays(d, 1)) days.push(d)
//   const amounts = e.map(r => r.amount).sort((x, y) => x - y), n = amounts.length
//   const median = n ? (amounts[(n - 1) >> 1] + amounts[n >> 1]) / 2 : 0
//   const stats = [['Typical expense (median)', median], ['Average expense', n ? sum(e) / n : 0], ['Largest expense', amounts[n - 1] || 0], ['Spending per day', sum(e) / days.length]]

//   const base = { tooltip: { ...tooltip, trigger: 'axis' }, legend: { top: 0, textStyle: { color: css('--mute') } },
//     grid: { left: 60, right: 20, top: 40, bottom: 30 }, yAxis: { type: 'value', ...axis() } }
//   const running = SERIES.map(([name, kind, color]) => {
//     const daily = groupBy(select(data, kind, range, person), r => r.date)
//     let t = 0
//     return { name, type: 'line', smooth: true, showSymbol: false, color, areaStyle: { opacity: 0.08 }, data: days.map(d => +(t += daily[d] || 0).toFixed(2)) }
//   })
//   if (budgets.Total && !person) {
//     let t = 0
//     running.push({ name: 'Limit', type: 'line', showSymbol: false, color: '#8b90a8', lineStyle: { type: 'dashed' }, data: days.map(d => +(t += limitFor(budgets.Total, d, d)).toFixed(2)) })
//   }
//   const end = toDate(b)
//   const months = Array.from({ length: 12 }, (_, i) => iso(new Date(end.getFullYear(), end.getMonth() - 11 + i, 1)).slice(0, 7))
//   const yearly = SERIES.map(([name, kind, color]) => {
//     const m = groupBy(select(data, kind, null, person), r => r.date.slice(0, 7))
//     return { name, type: 'line', smooth: true, symbolSize: 8, color, data: months.map(x => +(m[x] || 0).toFixed(2)) }
//   })
//   const daily = groupBy(e, r => r.date), sorted = Object.values(daily).sort((x, y) => x - y)
//   const yearBefore = addDays(b, -364)
//   const weekday = groupBy(e, r => WEEK[(toDate(r.date).getDay() + 6) % 7])
//   const groups = Object.keys(groupBy(e, r => r.group))
//   const quantile = (s, p) => { const i = (s.length - 1) * p, l = Math.floor(i); return s[l] + (s[Math.ceil(i)] - s[l]) * (i - l) }

//   return (
//     <>
//       <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
//         {stats.map(([name, v]) => <div className="card kpi" key={name}><small>{name}</small><b>{money(v)}</b></div>)}
//       </div>
//       <div className="grid">
//         <section className="card s6"><h2>Running total for the selected dates</h2><p className="sub">Drag the slider to zoom</p>
//           <Chart height={340} option={{ ...base, grid: { ...base.grid, bottom: 70 }, dataZoom: [{ type: 'slider', height: 22, bottom: 10 }],
//             xAxis: { type: 'category', data: days.map(d => nice(d, { day: 'numeric', month: 'short' })), ...axis() }, series: running }} />
//         </section>
//         <section className="card s6"><h2>12 months to {nice(b, { month: 'long', year: 'numeric' })}</h2><p className="sub">Income, spending and investing</p>
//           <Chart option={{ ...base, xAxis: { type: 'category', data: months.map(m => nice(m + '-01', { month: 'short', year: '2-digit' })), ...axis() }, series: yearly }} />
//         </section>
//         <section className="card s6"><h2>Spending calendar</h2><p className="sub">Click a day to see its expenses</p>
//           <Chart height={220} minWidth={720} onClick={p => openDay(p.value[0])} option={{
//             tooltip: { ...tooltip, formatter: p => `${nice(p.value[0])}: ${money(p.value[1])}` },
//             visualMap: { show: false, min: 0, max: sorted[Math.floor(sorted.length * 0.9)] || 100, inRange: { color: ['#dcdbfb', '#4b45e8'] } },
//             calendar: { range: days.length < 150 || a < yearBefore ? [yearBefore, b] : [a, b], top: 30, left: 40, right: 10, cellSize: ['auto', 24],
//               splitLine: { show: false }, itemStyle: { color: 'transparent', borderColor: css('--line') },
//               dayLabel: { firstDay: 1, color: css('--mute') }, monthLabel: { color: css('--mute') }, yearLabel: { show: false } },
//             series: [{ type: 'heatmap', coordinateSystem: 'calendar', data: Object.entries(daily).map(([d, v]) => [d, +v.toFixed(2)]) }],
//           }} />
//         </section>
//         <section className="card s3"><h2>By weekday</h2><p className="sub">Total spent</p>
//           <Chart option={{ tooltip, grid: base.grid, xAxis: { type: 'category', data: WEEK, ...axis() }, yAxis: base.yAxis,
//             series: [{ type: 'bar', data: WEEK.map(d => +(weekday[d] || 0).toFixed(2)), itemStyle: { color: '#4b45e8', borderRadius: [7, 7, 0, 0] } }] }} />
//         </section>
//         <section className="card s3"><h2>Spread of expense sizes</h2><p className="sub">Lowest, quartiles and highest by category</p>
//           <Chart option={{
//             tooltip: { ...tooltip, trigger: 'item', formatter: p => `${p.name}<br>Lowest ${money(p.value[1])}<br>Median ${money(p.value[3])}<br>Highest ${money(p.value[5])}` },
//             grid: { left: 80, right: 20, top: 10, bottom: 30 }, xAxis: { type: 'value', ...axis() }, yAxis: { type: 'category', data: groups, ...axis() },
//             series: [{ type: 'boxplot', data: groups.map(g => {
//               const s = e.filter(r => r.group === g).map(r => r.amount).sort((x, y) => x - y)
//               return { value: [0, 0.25, 0.5, 0.75, 1].map(p => quantile(s, p)), itemStyle: { color: COLOURS[g] + '33', borderColor: COLOURS[g] } }
//             }) }],
//           }} />
//         </section>
//         <section className="card s6"><h2>Every subcategory</h2><p className="sub">Bigger block means more spent</p>
//           <Chart height={340} option={{ tooltip, series: [{ type: 'treemap', roam: false, breadcrumb: { show: false }, left: 0, right: 0, top: 0, bottom: 0,
//             itemStyle: { gapWidth: 3, borderRadius: 8 }, label: { formatter: '{b}' },
//             data: groups.map(g => ({ name: g, itemStyle: { color: COLOURS[g] }, children: Object.entries(groupBy(e.filter(r => r.group === g), r => r.sub))
//               .map(([name, value]) => ({ name, value: +value.toFixed(2), itemStyle: { color: COLOURS[g] } })) })) }] }} />
//         </section>
//       </div>
//     </>
//   )
// }



// import { useRef, useState } from 'react'
// import Chart, { tooltip, axis, css } from './Chart'
// import { COLOURS } from './config'
// import { money, nice, iso, toDate, addDays, select, sum, groupBy, limitFor } from './utils'
// import './analytics.css'

// const SERIES = [['Income', 'income', '#0f9f74'], ['Spending', 'expense', '#ec4d68'], ['Invested', 'investment', '#2583ea']]
// const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
// const round = v => +v.toFixed(2)
// const colourOf = g => COLOURS[g] || '#8b90a8'
// const largestFirst = object => Object.entries(object).sort((a, b) => b[1] - a[1])
// const monthName = m => nice(m + '-01', { month: 'short', year: '2-digit' })
// const lastMonths = (end, count) => {
//   const d = toDate(end)
//   return Array.from({ length: count }, (_, i) => iso(new Date(d.getFullYear(), d.getMonth() - count + 1 + i, 1)).slice(0, 7))
// }

// function Card({ title, note, action, innerRef, children }) {
//   return (
//     <section className="card s6" ref={innerRef}>
//       <div className="head"><div><h2>{title}</h2><p className="sub">{note}</p></div>{action}</div>
//       {children}
//     </section>
//   )
// }

// function Toggle({ options, value, onChange }) {
//   return <div className="seg">{options.map(([v, label]) => <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{label}</button>)}</div>
// }

// function Spark({ values, colour }) {
//   const max = Math.max(...values, 1)
//   const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${27 - (v / max) * 24}`).join(' ')
//   return (
//     <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
//       <polyline points={points} fill="none" stroke={colour} strokeWidth="2" vectorEffect="non-scaling-stroke" />
//     </svg>
//   )
// }

// export default function Analytics({ data, budgets, range, person, openDay }) {
//   const [drill, setDrill] = useState({ group: null, sub: null })
//   const [mode, setMode] = useState('cluster')
//   const [span, setSpan] = useState(6)
//   const [chosen, setChosen] = useState(null) // null means "the four biggest"
//   const drillRef = useRef(null)

//   const [a, b] = range, days = []
//   for (let d = a; d <= b; d = addDays(d, 1)) days.push(d)
//   const expenses = select(data, 'expense', range, person)
//   const history = select(data, 'expense', null, person)
//   const total = sum(expenses)
//   const previous = select(data, 'expense', [addDays(a, -days.length), addDays(a, -1)], person)
//   const byGroup = groupBy(expenses, r => r.group)
//   const ranked = largestFirst(byGroup)

//   const amounts = expenses.map(r => r.amount).sort((x, y) => x - y), n = amounts.length
//   const median = n ? (amounts[(n - 1) >> 1] + amounts[n >> 1]) / 2 : 0
//   const stats = [['Typical expense (median)', median], ['Average expense', n ? total / n : 0],
//     ['Largest expense', amounts[n - 1] || 0], ['Spending per day', total / days.length]]

//   const base = { tooltip: { ...tooltip, trigger: 'axis' }, legend: { top: 0, textStyle: { color: css('--mute') } },
//     grid: { left: 62, right: 20, top: 45, bottom: 30 }, yAxis: { type: 'value', ...axis() } }

//   const openDrill = (group, sub = null) => {
//     setDrill({ group, sub })
//     drillRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
//   }

//   /* ---- Tiles ---- */
//   const sixMonths = lastMonths(b, 6)
//   const limitTotal = g => budgets[g] ? limitFor(budgets[g], a, b) : 0
//   const household = groupBy(select(data, 'expense', range, 0), r => r.group)

//   /* ---- Clustered columns by month ---- */
//   const months = lastMonths(b, span)
//   const inMonths = history.filter(r => months.includes(r.date.slice(0, 7)))
//   const allGroups = largestFirst(groupBy(inMonths, r => r.group)).map(x => x[0])
//   const shown = chosen ?? allGroups.slice(0, 4)
//   const toggleGroup = g => setChosen(shown.includes(g) ? shown.filter(x => x !== g) : [...shown, g])
//   const columns = allGroups.filter(g => shown.includes(g)).map(g => {
//     const values = groupBy(inMonths.filter(r => r.group === g), r => r.date.slice(0, 7))
//     return { name: g, type: 'bar', stack: mode === 'stack' ? 'all' : undefined, color: colourOf(g), barGap: '8%',
//       emphasis: { focus: 'series' }, itemStyle: { borderRadius: mode === 'stack' ? 0 : [5, 5, 0, 0] },
//       data: months.map(m => round(values[m] || 0)) }
//   })

//   /* ---- Drill-down ---- */
//   const inGroup = expenses.filter(r => r.group === drill.group)
//   const level = drill.group ? largestFirst(groupBy(inGroup, r => r.sub)) : ranked
//   const detail = inGroup.filter(r => r.sub === drill.sub).sort((x, y) => y.date.localeCompare(x.date))

//   /* ---- Bubbles: one per subcategory ---- */
//   const bubbles = Object.values(expenses.reduce((all, r) => {
//     const key = `${r.group}|${r.sub}`
//     all[key] ||= { group: r.group, sub: r.sub, count: 0, total: 0 }
//     all[key].count += 1
//     all[key].total += r.amount
//     return all
//   }, {}))
//   const biggest = Math.max(...bubbles.map(x => x.total), 1)

//   /* ---- Waterfall: income down to what is left ---- */
//   const income = sum(select(data, 'income', range, person))
//   const invested = sum(select(data, 'investment', range, person))
//   const steps = []
//   let balance = income
//   if (income) steps.push({ name: 'Income', from: 0, to: income, colour: '#0f9f74' })
//   const outgoing = [...ranked.slice(0, 6).map(([g, v]) => [g, v, colourOf(g)]),
//     ...(ranked.length > 6 ? [['Everything else', sum(expenses.filter(r => ranked.slice(6).some(x => x[0] === r.group))), '#8b90a8']] : []),
//     ...(invested ? [['Invested', invested, '#2583ea']] : [])]
//   outgoing.forEach(([name, value, colour]) => { steps.push({ name, from: balance, to: balance - value, colour }); balance -= value })
//   if (income) steps.push({ name: balance >= 0 ? 'Left over' : 'Shortfall', from: 0, to: balance, colour: balance >= 0 ? '#0f9f74' : '#ec4d68' })

//   /* ---- Pareto ---- */
//   const subTotals = largestFirst(groupBy(expenses, r => r.sub === 'Other' ? `${r.group}: other` : r.sub))
//   let cumulative = 0
//   const pareto = subTotals.slice(0, 10).map(([name, value]) => ({ name, value, share: (cumulative += value) / total * 100 }))

//   /* ---- Trends ---- */
//   const running = SERIES.map(([name, kind, color]) => {
//     const daily = groupBy(select(data, kind, range, person), r => r.date)
//     let t = 0
//     return { name, type: 'line', smooth: true, showSymbol: false, color, areaStyle: { opacity: 0.08 }, data: days.map(d => round(t += daily[d] || 0)) }
//   })
//   if (budgets.Total && !person) {
//     let t = 0
//     running.push({ name: 'Limit', type: 'line', showSymbol: false, color: '#8b90a8', lineStyle: { type: 'dashed' }, data: days.map(d => round(t += limitFor(budgets.Total, d, d))) })
//   }
//   const twelve = lastMonths(b, 12)
//   const yearly = SERIES.map(([name, kind, color]) => {
//     const m = groupBy(select(data, kind, null, person), r => r.date.slice(0, 7))
//     return { name, type: 'line', smooth: true, symbolSize: 8, color, data: twelve.map(x => round(m[x] || 0)) }
//   })
//   const daily = groupBy(expenses, r => r.date), sorted = Object.values(daily).sort((x, y) => x - y)
//   const yearBefore = addDays(b, -364)
//   const weekday = groupBy(expenses, r => WEEK[(toDate(r.date).getDay() + 6) % 7])

//   const empty = <p className="sub">No expenses for these dates.</p>

//   return (
//     <>
//       <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
//         {stats.map(([name, v]) => <div className="card kpi" key={name}><small>{name}</small><b>{money(v)}</b></div>)}
//       </div>

//       <div className="grid">
//         <Card title="Categories at a glance" note="Select a tile to drill into it. The line shows the last 6 months.">
//           {ranked.length ? (
//             <div className="tiles">
//               {ranked.map(([g, value]) => {
//                 const before = sum(previous.filter(r => r.group === g))
//                 const monthly = groupBy(history.filter(r => r.group === g), r => r.date.slice(0, 7))
//                 const over = limitTotal(g) && (household[g] || 0) > limitTotal(g)
//                 return (
//                   <button key={g} className={`tile ${drill.group === g ? 'on' : ''}`} style={{ '--c': colourOf(g) }} onClick={() => openDrill(g)}>
//                     <span className="name"><span>{g}</span><span>{(value / total * 100).toFixed(0)}%</span></span>
//                     <span className="amt">{money(value)}</span>
//                     <small>{before ? `${value >= before ? '▲' : '▼'} ${Math.abs((value - before) / before * 100).toFixed(0)}% vs previous period` : 'Nothing in the previous period'}</small>
//                     <small style={over ? { color: 'var(--out)', fontWeight: 700 } : undefined}>
//                       {limitTotal(g) ? (over ? 'Over the household limit' : 'Within the household limit') : `${expenses.filter(r => r.group === g).length} expense(s)`}
//                     </small>
//                     <Spark values={sixMonths.map(m => monthly[m] || 0)} colour={colourOf(g)} />
//                   </button>
//                 )
//               })}
//             </div>
//           ) : empty}
//         </Card>

//         <Card innerRef={drillRef} title="Drill-down" note="Category, then subcategory, then each expense. Click a column.">
//           <div className="crumbs">
//             <button disabled={!drill.group} onClick={() => setDrill({ group: null, sub: null })}>All categories</button>
//             {drill.group && <><span>›</span><button disabled={!drill.sub} onClick={() => setDrill({ group: drill.group, sub: null })}>{drill.group}</button></>}
//             {drill.sub && <><span>›</span><button disabled>{drill.sub}</button></>}
//           </div>
//           {drill.sub ? (
//             detail.length ? detail.map(r => (
//               <div className="row" key={r.id}><div>{r.description || r.sub}<small>{nice(r.date)}</small></div><span className="num">{money(r.amount)}</span></div>
//             )) : empty
//           ) : level.length ? (
//             <Chart height={300} minWidth={Math.max(320, level.length * 70)}
//               onClick={p => drill.group ? setDrill({ group: drill.group, sub: p.name }) : setDrill({ group: p.name, sub: null })}
//               option={{ tooltip, grid: base.grid, yAxis: base.yAxis,
//                 xAxis: { type: 'category', data: level.map(x => x[0]), ...axis(), axisLabel: { interval: 0, width: 80, overflow: 'break' } },
//                 series: [{ type: 'bar', barMaxWidth: 56, cursor: 'pointer', label: { show: true, position: 'top', formatter: p => Math.round(p.value).toLocaleString(), color: css('--mute') },
//                   data: level.map(([name, v]) => ({ value: round(v), itemStyle: { color: colourOf(drill.group || name), borderRadius: [7, 7, 0, 0] } })) }] }} />
//           ) : empty}
//         </Card>

//         <Card title="Spending by month and category" note="Choose categories below. Click a column to drill into that category."
//           action={<div className="chips">
//             <Toggle value={mode} onChange={setMode} options={[['cluster', 'Clustered'], ['stack', 'Stacked']]} />
//             <Toggle value={span} onChange={setSpan} options={[[3, '3 months'], [6, '6 months'], [12, '12 months']]} />
//           </div>}>
//           <div className="chips">
//             {allGroups.map(g => <button key={g} className={`chip ${shown.includes(g) ? 'on' : ''}`} style={{ '--c': colourOf(g) }} aria-pressed={shown.includes(g)} onClick={() => toggleGroup(g)}>{g}</button>)}
//           </div>
//           {columns.length ? (
//             <Chart height={340} minWidth={Math.max(360, span * columns.length * 17)} onClick={p => openDrill(p.seriesName)} option={{
//               ...base, legend: { show: false }, grid: { ...base.grid, top: 20 },
//               tooltip: { ...tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
//               xAxis: { type: 'category', data: months.map(monthName), ...axis() }, series: columns }} />
//           ) : <p className="sub">Select at least one category.</p>}
//           <p className="sub">The column chart and drill-down use different dates: months here end at your end date, while the drill-down uses your selected range.</p>
//         </Card>

//         {/* <Card title="Spending bubbles" note="One bubble per subcategory. Right means bought more often, higher means costlier each time, bigger means more in total.">
//           {bubbles.length ? (
//             <Chart height={400} minWidth={560} onClick={p => openDrill(p.data.group, p.data.name)} option={{
//               tooltip: { ...tooltip, formatter: p => `${p.data.group}: ${p.data.name}<br>${p.value[0]} times, ${money(p.value[1])} each<br>Total ${money(p.value[2])}` },
//               legend: { top: 0, type: 'scroll', textStyle: { color: css('--mute') } },
//               grid: { left: 62, right: 40, top: 55, bottom: 45 },
//               xAxis: { type: 'value', name: 'Number of expenses', nameLocation: 'middle', nameGap: 28, minInterval: 1, ...axis() },
//               yAxis: { type: 'log', name: 'Average S$', ...axis() },
//               series: Object.keys(byGroup).map(g => ({ name: g, type: 'scatter', color: colourOf(g), emphasis: { focus: 'series', label: { show: true } },
//                 symbolSize: v => 14 + Math.sqrt(v[2] / biggest) * 56, itemStyle: { opacity: 0.72 },
//                 label: { show: false, formatter: p => p.data.name, position: 'top', color: css('--ink') },
//                 data: bubbles.filter(x => x.group === g).map(x => ({ name: x.sub, group: g, value: [x.count, round(x.total / x.count), round(x.total)] })) })),
//             }} />
//           ) : empty}
//         </Card>

//         <Card title="From income to what is left" note="Each step takes money away from your income">
//           {steps.length ? (
//             <Chart height={340} minWidth={620} option={{
//               tooltip: { ...tooltip, formatter: p => `${steps[p.dataIndex].name}: ${money(Math.abs(steps[p.dataIndex].to - steps[p.dataIndex].from))}` },
//               grid: base.grid, yAxis: base.yAxis,
//               xAxis: { type: 'category', data: steps.map(s => s.name), ...axis(), axisLabel: { interval: 0, width: 72, overflow: 'break' } },
//               series: [{ type: 'custom', encode: { x: 0, y: [1, 2] }, data: steps.map((s, i) => [i, s.from, s.to]),
//                 renderItem: (params, api) => {
//                   const x = api.value(0), from = api.coord([x, api.value(1)]), to = api.coord([x, api.value(2)]), width = api.size([1, 0])[0] * 0.6
//                   return { type: 'rect', shape: { x: from[0] - width / 2, y: Math.min(from[1], to[1]), width, height: Math.max(Math.abs(to[1] - from[1]), 1), r: 5 },
//                     style: { fill: steps[params.dataIndex].colour } }
//                 } }],
//             }} />
//           ) : empty}
//         </Card>

//         <Card title="Where most of the money goes" note="Ten biggest subcategories. The line adds up their share of all spending.">
//           {pareto.length ? (
//             <Chart height={340} minWidth={620} option={{
//               ...base, grid: { ...base.grid, right: 48 },
//               tooltip: { ...tooltip, trigger: 'axis', valueFormatter: undefined,
//                 formatter: p => `${p[0].name}<br>${money(pareto[p[0].dataIndex].value)}<br>${pareto[p[0].dataIndex].share.toFixed(0)}% of spending so far` },
//               legend: { show: false },
//               xAxis: { type: 'category', data: pareto.map(x => x.name), ...axis(), axisLabel: { interval: 0, width: 72, overflow: 'break' } },
//               yAxis: [{ type: 'value', ...axis() }, { type: 'value', max: 100, axisLabel: { formatter: '{value}%' }, splitLine: { show: false } }],
//               series: [{ type: 'bar', data: pareto.map(x => round(x.value)), itemStyle: { color: '#4b45e8', borderRadius: [7, 7, 0, 0] } },
//                 { type: 'line', yAxisIndex: 1, data: pareto.map(x => +x.share.toFixed(1)), color: '#f5a524', symbolSize: 8 }],
//             }} />
//           ) : empty}
//         </Card> */}

//         <Card title="Running total for the selected dates" note="Drag the slider to zoom">
//           <Chart height={340} option={{ ...base, grid: { ...base.grid, bottom: 70 }, dataZoom: [{ type: 'slider', height: 22, bottom: 10 }],
//             xAxis: { type: 'category', data: days.map(d => nice(d, { day: 'numeric', month: 'short' })), ...axis() }, series: running }} />
//         </Card>
//         <Card title={`12 months to ${nice(b, { month: 'long', year: 'numeric' })}`} note="Income, spending and investing">
//           <Chart option={{ ...base, xAxis: { type: 'category', data: twelve.map(monthName), ...axis() }, series: yearly }} />
//         </Card>
//         <Card title="Spending calendar" note="Click a day to see its expenses">
//           <Chart height={220} minWidth={720} onClick={p => openDay(p.value[0])} option={{
//             tooltip: { ...tooltip, formatter: p => `${nice(p.value[0])}: ${money(p.value[1])}` },
//             visualMap: { show: false, min: 0, max: sorted[Math.floor(sorted.length * 0.9)] || 100, inRange: { color: ['#dcdbfb', '#4b45e8'] } },
//             calendar: { range: days.length < 150 || a < yearBefore ? [yearBefore, b] : [a, b], top: 30, left: 40, right: 10, cellSize: ['auto', 24],
//               splitLine: { show: false }, itemStyle: { color: 'transparent', borderColor: css('--line') },
//               dayLabel: { firstDay: 1, color: css('--mute') }, monthLabel: { color: css('--mute') }, yearLabel: { show: false } },
//             series: [{ type: 'heatmap', coordinateSystem: 'calendar', data: Object.entries(daily).map(([d, v]) => [d, round(v)]) }],
//           }} />
//         </Card>
//         <Card title="By weekday" note="Total spent">
//           <Chart option={{ tooltip, grid: base.grid, xAxis: { type: 'category', data: WEEK, ...axis() }, yAxis: base.yAxis,
//             series: [{ type: 'bar', barMaxWidth: 70, data: WEEK.map(d => round(weekday[d] || 0)), itemStyle: { color: '#4b45e8', borderRadius: [7, 7, 0, 0] } }] }} />
//         </Card>
//       </div>
//     </>
//   )
// }


import { useRef, useState } from 'react'
import Chart, { tooltip, axis, css } from './Chart'
import { COLOURS } from './config'
import { money, nice, iso, toDate, addDays, select, sum, groupBy, limitFor } from './utils'
import './analytics.css'

const SERIES = [['Income', 'income', '#0f9f74'], ['Spending', 'expense', '#ec4d68'], ['Invested', 'investment', '#2583ea']]
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const round = v => +v.toFixed(2)
const colourOf = g => COLOURS[g] || '#8b90a8'
const largestFirst = object => Object.entries(object).sort((a, b) => b[1] - a[1])
const monthName = m => nice(m + '-01', { month: 'short', year: '2-digit' })
const lastMonths = (end, count) => {
  const d = toDate(end)
  return Array.from({ length: count }, (_, i) => iso(new Date(d.getFullYear(), d.getMonth() - count + 1 + i, 1)).slice(0, 7))
}

function Card({ title, note, action, innerRef, children }) {
  return (
    <section className="card s6" ref={innerRef}>
      <div className="head"><div><h2>{title}</h2><p className="sub">{note}</p></div>{action}</div>
      {children}
    </section>
  )
}

function Toggle({ options, value, onChange }) {
  return <div className="seg">{options.map(([v, label]) => <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{label}</button>)}</div>
}

function Spark({ values, colour }) {
  const max = Math.max(...values, 1)
  const points = values.map((v, i) => `${(i / (values.length - 1)) * 100},${27 - (v / max) * 24}`).join(' ')
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" stroke={colour} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export default function Analytics({ data, budgets, range, person, openDay }) {
  const [drill, setDrill] = useState({ group: null, sub: null })
  const [mode, setMode] = useState('cluster')
  const [span, setSpan] = useState(6)
  const [chosen, setChosen] = useState(null) // null means "the four biggest"
  const drillRef = useRef(null)

  const [a, b] = range, days = []
  for (let d = a; d <= b; d = addDays(d, 1)) days.push(d)
  const expenses = select(data, 'expense', range, person)
  const history = select(data, 'expense', null, person)
  const total = sum(expenses)
  const previous = select(data, 'expense', [addDays(a, -days.length), addDays(a, -1)], person)
  const byGroup = groupBy(expenses, r => r.group)
  const ranked = largestFirst(byGroup)

  const amounts = expenses.map(r => r.amount).sort((x, y) => x - y), n = amounts.length
  const median = n ? (amounts[(n - 1) >> 1] + amounts[n >> 1]) / 2 : 0
  const stats = [['Typical expense (median)', median], ['Average expense', n ? total / n : 0],
    ['Largest expense', amounts[n - 1] || 0], ['Spending per day', total / days.length]]

  const base = { tooltip: { ...tooltip, trigger: 'axis' }, legend: { top: 0, textStyle: { color: css('--mute') } },
    grid: { left: 62, right: 20, top: 45, bottom: 30 }, yAxis: { type: 'value', ...axis() } }

  const openDrill = (group, sub = null) => {
    setDrill({ group, sub })
    drillRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  /* ---- Tiles ---- */
  const sixMonths = lastMonths(b, 6)
  const limitTotal = g => budgets[g] ? limitFor(budgets[g], a, b) : 0
  const household = groupBy(select(data, 'expense', range, 0), r => r.group)

  /* ---- Clustered columns by month ---- */
  const months = lastMonths(b, span)
  const inMonths = history.filter(r => months.includes(r.date.slice(0, 7)))
  const allGroups = largestFirst(groupBy(inMonths, r => r.group)).map(x => x[0])
  const shown = chosen ?? allGroups.slice(0, 4)
  const toggleGroup = g => setChosen(shown.includes(g) ? shown.filter(x => x !== g) : [...shown, g])
  const columns = allGroups.filter(g => shown.includes(g)).map(g => {
    const values = groupBy(inMonths.filter(r => r.group === g), r => r.date.slice(0, 7))
    return { name: g, type: 'bar', stack: mode === 'stack' ? 'all' : undefined, color: colourOf(g), barGap: '8%',
      emphasis: { focus: 'series' }, itemStyle: { borderRadius: mode === 'stack' ? 0 : [5, 5, 0, 0] },
      data: months.map(m => round(values[m] || 0)) }
  })

  /* ---- Drill-down ---- */
  const inGroup = expenses.filter(r => r.group === drill.group)
  const level = drill.group ? largestFirst(groupBy(inGroup, r => r.sub)) : ranked
  const detail = inGroup.filter(r => r.sub === drill.sub).sort((x, y) => y.date.localeCompare(x.date))

  /* ---- Bubbles: one per subcategory ---- */
  const bubbles = Object.values(expenses.reduce((all, r) => {
    const key = `${r.group}|${r.sub}`
    all[key] ||= { group: r.group, sub: r.sub, count: 0, total: 0 }
    all[key].count += 1
    all[key].total += r.amount
    return all
  }, {}))
  const biggest = Math.max(...bubbles.map(x => x.total), 1)

  /* ---- Waterfall: income down to what is left ---- */
  const income = sum(select(data, 'income', range, person))
  const invested = sum(select(data, 'investment', range, person))
  const steps = []
  let balance = income
  if (income) steps.push({ name: 'Income', from: 0, to: income, colour: '#0f9f74' })
  const outgoing = [...ranked.slice(0, 6).map(([g, v]) => [g, v, colourOf(g)]),
    ...(ranked.length > 6 ? [['Everything else', sum(expenses.filter(r => ranked.slice(6).some(x => x[0] === r.group))), '#8b90a8']] : []),
    ...(invested ? [['Invested', invested, '#2583ea']] : [])]
  outgoing.forEach(([name, value, colour]) => { steps.push({ name, from: balance, to: balance - value, colour }); balance -= value })
  if (income) steps.push({ name: balance >= 0 ? 'Left over' : 'Shortfall', from: 0, to: balance, colour: balance >= 0 ? '#0f9f74' : '#ec4d68' })

  /* ---- Pareto ---- */
  const subTotals = largestFirst(groupBy(expenses, r => r.sub === 'Other' ? `${r.group}: other` : r.sub))
  let cumulative = 0
  const pareto = subTotals.slice(0, 10).map(([name, value]) => ({ name, value, share: (cumulative += value) / total * 100 }))

  /* ---- Trends ---- */
  const running = SERIES.map(([name, kind, color]) => {
    const daily = groupBy(select(data, kind, range, person), r => r.date)
    let t = 0
    return { name, type: 'line', smooth: true, showSymbol: false, color, areaStyle: { opacity: 0.08 }, data: days.map(d => round(t += daily[d] || 0)) }
  })
  if (budgets.Total && !person) {
    let t = 0
    running.push({ name: 'Limit', type: 'line', showSymbol: false, color: '#8b90a8', lineStyle: { type: 'dashed' }, data: days.map(d => round(t += limitFor(budgets.Total, d, d))) })
  }
  const twelve = lastMonths(b, 12)
  const yearly = SERIES.map(([name, kind, color]) => {
    const m = groupBy(select(data, kind, null, person), r => r.date.slice(0, 7))
    return { name, type: 'line', smooth: true, symbolSize: 8, color, data: twelve.map(x => round(m[x] || 0)) }
  })
  const daily = groupBy(expenses, r => r.date), sorted = Object.values(daily).sort((x, y) => x - y)
  const yearBefore = addDays(b, -364)
  const weekday = groupBy(expenses, r => WEEK[(toDate(r.date).getDay() + 6) % 7])

  const empty = <p className="sub">No expenses for these dates.</p>

  return (
    <>
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
        {stats.map(([name, v]) => <div className="card kpi" key={name}><small>{name}</small><b>{money(v)}</b></div>)}
      </div>

      <div className="grid">
        <Card title="Categories at a glance" note="Select a tile to drill into it. The line shows the last 6 months.">
          {ranked.length ? (
            <div className="tiles">
              {ranked.map(([g, value]) => {
                const before = sum(previous.filter(r => r.group === g))
                const monthly = groupBy(history.filter(r => r.group === g), r => r.date.slice(0, 7))
                const over = limitTotal(g) && (household[g] || 0) > limitTotal(g)
                return (
                  <button key={g} className={`tile ${drill.group === g ? 'on' : ''}`} style={{ '--c': colourOf(g) }} onClick={() => openDrill(g)}>
                    <span className="name"><span>{g}</span><span>{(value / total * 100).toFixed(0)}%</span></span>
                    <span className="amt">{money(value)}</span>
                    <small>{before ? `${value >= before ? '▲' : '▼'} ${Math.abs((value - before) / before * 100).toFixed(0)}% vs previous period` : 'Nothing in the previous period'}</small>
                    <small style={over ? { color: 'var(--out)', fontWeight: 700 } : undefined}>
                      {limitTotal(g) ? (over ? 'Over the household limit' : 'Within the household limit') : `${expenses.filter(r => r.group === g).length} expense(s)`}
                    </small>
                    <Spark values={sixMonths.map(m => monthly[m] || 0)} colour={colourOf(g)} />
                  </button>
                )
              })}
            </div>
          ) : empty}
        </Card>

        <Card innerRef={drillRef} title="Drill-down" note="Category, then subcategory, then each expense. Click a column.">
          <div className="crumbs">
            <button disabled={!drill.group} onClick={() => setDrill({ group: null, sub: null })}>All categories</button>
            {drill.group && <><span>›</span><button disabled={!drill.sub} onClick={() => setDrill({ group: drill.group, sub: null })}>{drill.group}</button></>}
            {drill.sub && <><span>›</span><button disabled>{drill.sub}</button></>}
          </div>
          {drill.sub ? (
            detail.length ? detail.map(r => (
              <div className="row" key={r.id}><div>{r.description || r.sub}<small>{nice(r.date)}</small></div><span className="num">{money(r.amount)}</span></div>
            )) : empty
          ) : level.length ? (
            <Chart height={300} minWidth={Math.max(320, level.length * 70)}
              onClick={p => drill.group ? setDrill({ group: drill.group, sub: p.name }) : setDrill({ group: p.name, sub: null })}
              option={{ tooltip, grid: base.grid, yAxis: base.yAxis,
                xAxis: { type: 'category', data: level.map(x => x[0]), ...axis(), axisLabel: { interval: 0, width: 80, overflow: 'break' } },
                series: [{ type: 'bar', barMaxWidth: 56, cursor: 'pointer', label: { show: true, position: 'top', formatter: p => Math.round(p.value).toLocaleString(), color: css('--mute') },
                  data: level.map(([name, v]) => ({ value: round(v), itemStyle: { color: colourOf(drill.group || name), borderRadius: [7, 7, 0, 0] } })) }] }} />
          ) : empty}
        </Card>

        <Card title="Spending by month and category" note="Choose categories below. Click a column to drill into that category."
          action={<div className="chips">
            <Toggle value={mode} onChange={setMode} options={[['cluster', 'Clustered'], ['stack', 'Stacked']]} />
            <Toggle value={span} onChange={setSpan} options={[[3, '3 months'], [6, '6 months'], [12, '12 months']]} />
          </div>}>
          <div className="chips">
            {allGroups.map(g => <button key={g} className={`chip ${shown.includes(g) ? 'on' : ''}`} style={{ '--c': colourOf(g) }} aria-pressed={shown.includes(g)} onClick={() => toggleGroup(g)}>{g}</button>)}
          </div>
          {columns.length ? (
            <Chart height={340} minWidth={Math.max(360, span * columns.length * 17)} onClick={p => openDrill(p.seriesName)} option={{
              ...base, legend: { show: false }, grid: { ...base.grid, top: 20 },
              tooltip: { ...tooltip, trigger: 'axis', axisPointer: { type: 'shadow' } },
              xAxis: { type: 'category', data: months.map(monthName), ...axis() }, series: columns }} />
          ) : <p className="sub">Select at least one category.</p>}
          <p className="sub">The column chart and drill-down use different dates: months here end at your end date, while the drill-down uses your selected range.</p>
        </Card>

        <Card title="From income to what is left" note="Each step takes money away from your income">
          {steps.length ? (
            <Chart height={340} minWidth={620} option={{
              tooltip: { ...tooltip, formatter: p => `${steps[p.dataIndex].name}: ${money(Math.abs(steps[p.dataIndex].to - steps[p.dataIndex].from))}` },
              grid: base.grid, yAxis: base.yAxis,
              xAxis: { type: 'category', data: steps.map(s => s.name), ...axis(), axisLabel: { interval: 0, width: 72, overflow: 'break' } },
              series: [{ type: 'custom', encode: { x: 0, y: [1, 2] }, data: steps.map((s, i) => [i, s.from, s.to]),
                renderItem: (params, api) => {
                  const x = api.value(0), from = api.coord([x, api.value(1)]), to = api.coord([x, api.value(2)]), width = api.size([1, 0])[0] * 0.6
                  return { type: 'rect', shape: { x: from[0] - width / 2, y: Math.min(from[1], to[1]), width, height: Math.max(Math.abs(to[1] - from[1]), 1), r: 5 },
                    style: { fill: steps[params.dataIndex].colour } }
                } }],
            }} />
          ) : empty}
        </Card>

        <Card title="Where most of the money goes" note="Ten biggest subcategories. The line adds up their share of all spending.">
          {pareto.length ? (
            <Chart height={340} minWidth={620} option={{
              ...base, grid: { ...base.grid, right: 48 },
              tooltip: { ...tooltip, trigger: 'axis', valueFormatter: undefined,
                formatter: p => `${p[0].name}<br>${money(pareto[p[0].dataIndex].value)}<br>${pareto[p[0].dataIndex].share.toFixed(0)}% of spending so far` },
              legend: { show: false },
              xAxis: { type: 'category', data: pareto.map(x => x.name), ...axis(), axisLabel: { interval: 0, width: 72, overflow: 'break' } },
              yAxis: [{ type: 'value', ...axis() }, { type: 'value', max: 100, axisLabel: { formatter: '{value}%' }, splitLine: { show: false } }],
              series: [{ type: 'bar', data: pareto.map(x => round(x.value)), itemStyle: { color: '#4b45e8', borderRadius: [7, 7, 0, 0] } },
                { type: 'line', yAxisIndex: 1, data: pareto.map(x => +x.share.toFixed(1)), color: '#f5a524', symbolSize: 8 }],
            }} />
          ) : empty}
        </Card>

        <Card title="Every subcategory" note="Bigger block means more spent. Click a block to see its expenses in the drill-down.">
          {ranked.length ? (
            <Chart height={460} minWidth={560} onClick={p => p.data?.group && openDrill(p.data.group, p.data.sub)} option={{
              tooltip: { ...tooltip, formatter: p => p.data?.group
                ? `${p.data.sub ? `${p.data.group}: ${p.data.sub}` : p.data.group}<br>${money(p.value)} (${(p.value / total * 100).toFixed(1)}% of spending)` : '' },
              series: [{
                type: 'treemap', left: 0, right: 0, top: 0, bottom: 0,
                roam: false, nodeClick: false, breadcrumb: { show: false }, // fixed: no dragging or zooming
                label: { position: 'insideTopLeft', padding: 4, color: '#fff', overflow: 'truncate', lineHeight: 18,
                  formatter: p => `{name|${p.name}}\n${money(p.value)}`, rich: { name: { fontWeight: 700, color: '#fff', fontSize: 13 } } },
                upperLabel: { show: true, height: 28, color: '#fff', fontWeight: 700, overflow: 'truncate',
                  formatter: p => p.data?.group ? `${p.name}  ${(p.value / total * 100).toFixed(0)}%` : '' },
                itemStyle: { borderRadius: 8, gapWidth: 3 },
                levels: [
                  { itemStyle: { borderWidth: 0, gapWidth: 6 }, upperLabel: { show: false } },
                  { itemStyle: { borderWidth: 3, gapWidth: 2 } },
                  { itemStyle: { borderColor: 'rgba(255,255,255,.55)', borderWidth: 1 } },
                ],
                data: ranked.map(([g, value]) => ({
                  name: g, group: g, value: round(value), itemStyle: { color: colourOf(g), borderColor: colourOf(g) },
                  children: largestFirst(groupBy(expenses.filter(r => r.group === g), r => r.sub))
                    .map(([sub, v]) => ({ name: sub, group: g, sub, value: round(v), itemStyle: { color: colourOf(g) } })),
                })),
              }],
            }} />
          ) : empty}
        </Card>

        <Card title="Running total for the selected dates" note="Drag the slider to zoom">
          <Chart height={340} option={{ ...base, grid: { ...base.grid, bottom: 70 }, dataZoom: [{ type: 'slider', height: 22, bottom: 10 }],
            xAxis: { type: 'category', data: days.map(d => nice(d, { day: 'numeric', month: 'short' })), ...axis() }, series: running }} />
        </Card>
        <Card title={`12 months to ${nice(b, { month: 'long', year: 'numeric' })}`} note="Income, spending and investing">
          <Chart option={{ ...base, xAxis: { type: 'category', data: twelve.map(monthName), ...axis() }, series: yearly }} />
        </Card>
        <Card title="Spending calendar" note="Click a day to see its expenses">
          <Chart height={220} minWidth={720} onClick={p => openDay(p.value[0])} option={{
            tooltip: { ...tooltip, formatter: p => `${nice(p.value[0])}: ${money(p.value[1])}` },
            visualMap: { show: false, min: 0, max: sorted[Math.floor(sorted.length * 0.9)] || 100, inRange: { color: ['#dcdbfb', '#4b45e8'] } },
            calendar: { range: days.length < 150 || a < yearBefore ? [yearBefore, b] : [a, b], top: 30, left: 40, right: 10, cellSize: ['auto', 24],
              splitLine: { show: false }, itemStyle: { color: 'transparent', borderColor: css('--line') },
              dayLabel: { firstDay: 1, color: css('--mute') }, monthLabel: { color: css('--mute') }, yearLabel: { show: false } },
            series: [{ type: 'heatmap', coordinateSystem: 'calendar', data: Object.entries(daily).map(([d, v]) => [d, round(v)]) }],
          }} />
        </Card>
        <Card title="By weekday" note="Total spent">
          <Chart option={{ tooltip, grid: base.grid, xAxis: { type: 'category', data: WEEK, ...axis() }, yAxis: base.yAxis,
            series: [{ type: 'bar', barMaxWidth: 70, data: WEEK.map(d => round(weekday[d] || 0)), itemStyle: { color: '#4b45e8', borderRadius: [7, 7, 0, 0] } }] }} />
        </Card>
      </div>
    </>
  )
}