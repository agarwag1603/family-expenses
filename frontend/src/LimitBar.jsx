import { money } from './utils'

export default function LimitBar({ limit: l }) {
  const colour = l.used > 1 ? 'var(--out)' : l.used > 0.8 ? 'var(--warn)' : 'var(--in)'
  return (
    <div className="lim">
      <div><b>{l.name === 'Total' ? 'All spending' : l.name}</b><span>{money(l.spent)} of {money(l.limit)}</span></div>
      <div className="track"><i style={{ width: `${Math.min(l.used, 1) * 100}%`, background: colour }} /></div>
      <small style={{ color: colour }}>{l.used > 1 ? `Over by ${money(l.spent - l.limit)}` : `${money(l.limit - l.spent)} left`}</small>
    </div>
  )
}
