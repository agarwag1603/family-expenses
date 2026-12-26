import { useState } from 'react'
import { iso, toDate, nice, preset } from './utils'

export default function DatePicker({ range, onChange }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState(range[0].slice(0, 7))
  const [start, setStart] = useState(null)
  const pick = r => { onChange(r); setOpen(false); setStart(null) }
  const [a, b] = start ? [start, start] : range
  const [y, m] = view.split('-').map(Number)
  const shift = n => setView(iso(new Date(y, m - 1 + n, 1)).slice(0, 7))

  const month = offset => {
    const first = new Date(y, m - 1 + offset, 1), count = new Date(y, m + offset, 0).getDate(), lead = (first.getDay() + 6) % 7
    return (
      <div className="month">
        <div className="mhead">
          <button onClick={() => shift(-1)} aria-label="Previous month">‹</button>
          <span>{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</span>
          <button onClick={() => shift(1)} aria-label="Next month">›</button>
        </div>
        <div className="days">
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => <span key={d}>{d}</span>)}
          {Array.from({ length: lead }, (_, i) => <i key={'x' + i} />)}
          {Array.from({ length: count }, (_, i) => {
            const day = iso(new Date(first.getFullYear(), first.getMonth(), i + 1))
            return <button key={day} className={day === a || day === b ? 'end' : day > a && day < b ? 'in' : ''}
              onClick={() => start ? pick([start, day].sort()) : setStart(day)}>{i + 1}</button>
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="pop" onKeyDown={e => e.key === 'Escape' && setOpen(false)}>
      <button className="btn" onClick={() => { setOpen(!open); setStart(null); setView(range[0].slice(0, 7)) }}>
        📅 {nice(range[0], { day: 'numeric', month: 'short' })} to {nice(range[1])}
      </button>
      {open && (
        <div className="cal">
          <div className="presets">
            {['This month', 'Last month', 'Last 3 months', 'This year', 'Last 12 months'].map(p => <button key={p} onClick={() => pick(preset(p))}>{p}</button>)}
            <small className="sub">{start ? 'Now pick the end' : 'Or pick two dates'}</small>
          </div>
          {month(0)}{month(1)}
        </div>
      )}
    </div>
  )
}
