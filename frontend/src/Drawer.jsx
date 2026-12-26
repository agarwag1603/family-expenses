import { useState } from 'react'
import { CATEGORIES, KINDS } from './config'
import { iso } from './utils'

export default function Drawer({ kind, row, users, me, onClose, onSave }) {
  const k = KINDS[kind]
  const [f, setF] = useState({
    amount: row?.amount ?? '', description: row?.description ?? '', date: row?.date ?? iso(new Date()), uid: row?.uid ?? me,
    group: kind === 'expense' ? row?.group ?? 'Food' : '', sub: row?.sub ?? CATEGORIES.Food[0],
    field: kind === 'expense' ? '' : row?.group ?? k.options[0], repeat: 1,
  })
  const set = name => e => setF({ ...f, [name]: e.target.value })
  const unique = (list, current) => [...new Set(current ? [...list, current] : list)]

  const submit = e => {
    e.preventDefault()
    const data = { amount: +f.amount, description: f.description, [k.date]: f.date, [k.user]: +f.uid,
      ...(kind === 'expense' ? { category: `${f.group} > ${f.sub}` } : { [k.field]: f.field }) }
    onSave(data, row ? 1 : +f.repeat)
  }

  return (
    <>
      <div className="veil" onClick={onClose} />
      <form className="drawer" role="dialog" aria-label={`${row ? 'Edit' : 'Add'} ${kind}`} onSubmit={submit} onKeyDown={e => e.key === 'Escape' && onClose()}>
        <div className="row" style={{ border: 0 }}><h2>{row ? 'Edit' : 'Add'} {kind}</h2><button type="button" onClick={onClose} aria-label="Close">✕</button></div>
        <label>Amount (SGD)<input name="amount" type="number" step="0.01" min="0.01" max="1000000" required autoFocus value={f.amount} onChange={set('amount')} placeholder="0.00" style={{ fontSize: 26, fontWeight: 800 }} /></label>
        {kind === 'expense' ? (
          <div className="two">
            <label>Category<select name="group" value={f.group} onChange={e => setF({ ...f, group: e.target.value, sub: CATEGORIES[e.target.value][0] })}>
              {Object.keys(CATEGORIES).map(o => <option key={o}>{o}</option>)}</select></label>
            <label>Subcategory<select name="sub" value={f.sub} onChange={set('sub')}>
              {unique([...CATEGORIES[f.group], 'Other'], f.sub).map(o => <option key={o}>{o}</option>)}</select></label>
          </div>
        ) : (
          <label>{k.label}<select name="field" value={f.field} onChange={set('field')}>{unique(k.options, f.field).map(o => <option key={o}>{o}</option>)}</select></label>
        )}
        <label>{kind === 'investment' ? 'Ticker or fund name' : 'Description'}<input name="description" maxLength="250" value={f.description} onChange={set('description')} /></label>
        <div className="two">
          <label>Date<input name="date" type="date" required value={f.date} onChange={set('date')} /></label>
          <label>{k.who}<select name="uid" value={f.uid} onChange={set('uid')}>{users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
        </div>
        {!row && <label>Repeat monthly for this many months<input name="repeat" type="number" min="1" max="36" value={f.repeat} onChange={set('repeat')} /></label>}
        <button className="btn primary">{row ? 'Save changes' : `Save ${kind}`}</button>
      </form>
    </>
  )
}
