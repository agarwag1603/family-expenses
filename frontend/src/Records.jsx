import { useState } from 'react'
import { CATEGORIES, COLOURS, KINDS } from './config'
import { money, nice, select, sum, groupBy } from './utils'

export default function Records({ kind, data, range, person, users, nameOf, initialFilter, onEdit, onDelete, onChange }) {
  const k = KINDS[kind]
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState(initialFilter)
  const [sort, setSort] = useState(['date', -1])
  const [selected, setSelected] = useState(new Set())
  const [confirm, setConfirm] = useState(false)

  const all = select(data, kind, range, person)
  const q = query.toLowerCase()
  const value = r => sort[0] === 'who' ? nameOf(r.uid) : r[sort[0]]
  const list = all
    .filter(r => (!filter || r.group === filter) && (!q || [r.description, r.group, r.sub].join(' ').toLowerCase().includes(q)))
    .sort((x, y) => (typeof value(x) === 'number' ? value(x) - value(y) : String(value(x)).localeCompare(String(value(y)))) * sort[1] || y.id - x.id)
  // Only rows that are on screen can be acted on
  const picked = list.filter(r => selected.has(r.id))
  const toggle = id => { const next = new Set(selected); next.has(id) ? next.delete(id) : next.add(id); setSelected(next); setConfirm(false) }
  const clear = () => { setSelected(new Set()); setConfirm(false) }
  const total = sum(list)
  const top = Object.entries(groupBy(list, r => r.group)).sort((x, y) => y[1] - x[1]).slice(0, 6)

  const exportCsv = () => {
    const safe = v => { let s = String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"' }
    const lines = [['Date', 'Category', 'Subcategory', 'Description', k.who, 'Amount'],
      ...list.map(r => [r.date, r.group, r.sub || '', r.description, nameOf(r.uid), r.amount.toFixed(2)])].map(x => x.map(safe).join(',')).join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(['\ufeff' + lines], { type: 'text/csv' }))
    link.download = `${kind}s_${range.join('_')}.csv`
    link.click()
  }
  const Head = ({ id, children, className }) => (
    <th className={className} onClick={() => setSort([id, sort[0] === id ? -sort[1] : id === 'date' || id === 'amount' ? -1 : 1])}>
      {children}{sort[0] === id ? (sort[1] > 0 ? ' ↑' : ' ↓') : ''}
    </th>
  )

  return (
    <>
      {kind === 'investment' && (
        <div className="card" style={{ marginBottom: 16 }}>
          <small className="sub">Total put in up to {nice(range[1])} (not market value)</small>
          <div className="num" style={{ fontSize: 28 }}>{money(sum(select(data, kind, ['0000', range[1]], person)))}</div>
        </div>
      )}
      <div className="records">
        <div className="card">
          <div className="tools">
            <input id="q" placeholder="Search" aria-label="Search" value={query} onChange={e => { setQuery(e.target.value); clear() }} />
            <select aria-label="Filter" value={filter} onChange={e => { setFilter(e.target.value); clear() }}>
              <option value="">All {kind === 'expense' ? 'categories' : 'types'}</option>
              {[...new Set([...all.map(r => r.group), ...(filter ? [filter] : [])])].sort().map(c => <option key={c}>{c}</option>)}
            </select>
            <button className="btn" id="csv" onClick={exportCsv}>Download CSV</button>
          </div>
          <div className="scroll">
            {list.length ? (
              <table>
                <thead><tr>
                  <th><input type="checkbox" aria-label="Select all" checked={picked.length === list.length}
                    onChange={e => { setSelected(new Set(e.target.checked ? list.map(r => r.id) : [])); setConfirm(false) }} /></th>
                  <Head id="date">Date</Head><Head id="description">Details</Head><Head id="group" className="hide-s">{k.label || 'Category'}</Head>
                  <Head id="who" className="hide-s">{k.who}</Head><Head id="amount">Amount</Head><th />
                </tr></thead>
                <tbody>
                  {list.map(r => (
                    <tr key={r.id} data-id={r.id} className={selected.has(r.id) ? 'sel' : ''} onClick={() => toggle(r.id)}>
                      <td><input type="checkbox" aria-label="Select record" checked={selected.has(r.id)} readOnly /></td>
                      <td>{nice(r.date, { day: 'numeric', month: 'short', year: '2-digit' })}</td>
                      <td>{r.description || r.sub || r.group}</td>
                      <td className="hide-s"><span className="tag" style={{ '--c': COLOURS[r.group] || '#4b45e8' }}>{r.group}</span> <small className="sub">{r.sub}</small></td>
                      <td className="hide-s">{nameOf(r.uid)}</td>
                      <td className="num">{money(r.amount)}</td>
                      <td><button data-edit aria-label="Edit record" onClick={e => { e.stopPropagation(); onEdit(r) }}>✎</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="sub">No records match. Change the dates or filters, or add one with the button at the top.</p>}
          </div>
        </div>

        <aside className={`card panel ${picked.length ? 'active' : ''}`}>
          {picked.length === 0 ? (
            <>
              <div><small className="sub">{list.length} records shown</small><div className="big">{money(total)}</div></div>
              {top.map(([name, v]) => (
                <div key={name}>
                  <div className="row" style={{ border: 0, padding: 0 }}><span>{name}</span><span className="num">{money(v)}</span></div>
                  <div className="track"><i style={{ width: `${v / total * 100}%`, background: COLOURS[name] || 'var(--brand)' }} /></div>
                </div>
              ))}
              <p className="sub">Tick rows to delete or change several at once.</p>
            </>
          ) : (
            <>
              <div><small className="sub">{picked.length} selected</small><div className="big">{money(sum(picked))}</div></div>
              <div className="list">{picked.map(r => <div className="row" key={r.id}><div>{r.description || r.sub || r.group}<small>{nice(r.date)}</small></div><span className="num">{money(r.amount)}</span></div>)}</div>
              {picked.length === 1 && <button className="btn" onClick={() => onEdit(picked[0])}>Edit this record</button>}
              <label>Change {k.who.toLowerCase()}
                <select id="p-who" value="" onChange={e => { onChange(picked, { [k.user]: +e.target.value }); clear() }}>
                  <option value="">Choose a person</option>{users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </label>
              <label>Change {kind === 'expense' ? 'category' : 'type'}
                <select id="p-cat" value="" onChange={e => { onChange(picked, { [k.field || 'category']: e.target.value }); clear() }}>
                  <option value="">Choose one</option>
                  {kind === 'expense'
                    ? Object.entries(CATEGORIES).map(([g, subs]) => <optgroup key={g} label={g}>{[...subs, 'Other'].map(s => <option key={s} value={`${g} > ${s}`}>{s}</option>)}</optgroup>)
                    : k.options.map(o => <option key={o}>{o}</option>)}
                </select>
              </label>
              <button className="btn danger" id="p-del" onClick={() => { if (!confirm) return setConfirm(true); onDelete(picked); clear() }}>
                {confirm ? `Yes, delete ${picked.length}` : `Delete ${picked.length} selected`}
              </button>
              <button className="btn" onClick={clear}>Clear selection</button>
            </>
          )}
        </aside>
      </div>
    </>
  )
}
