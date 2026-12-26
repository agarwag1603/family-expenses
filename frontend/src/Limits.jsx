import LimitBar from './LimitBar'
import { CATEGORIES } from './config'
import { limitList } from './utils'

export default function Limits({ data, budgets, range, onSave }) {
  const current = Object.fromEntries(limitList(data, budgets, range).map(l => [l.name, l]))
  const submit = e => {
    e.preventDefault()
    onSave([...new FormData(e.target)].map(([category, v]) => ({ category, monthly_limit: +v || 0 })))
  }
  return (
    <form className="card" id="lf" onSubmit={submit} key={JSON.stringify(budgets)}>
      <h2>Monthly limits</h2><p className="sub">For the whole household. Leave blank for no limit. Progress covers the selected dates.</p>
      <div className="grid">
        {['Total', ...Object.keys(CATEGORIES)].map(c => (
          <div className="s2" key={c}>
            <label><b>{c === 'Total' ? 'All spending' : c}</b><input name={c} type="number" min="0" step="0.01" defaultValue={budgets[c] || ''} placeholder="No limit" /></label>
            {current[c] && <LimitBar limit={current[c]} />}
          </div>
        ))}
      </div>
      <button className="btn primary" style={{ marginTop: 16 }}>Save limits</button>
    </form>
  )
}
