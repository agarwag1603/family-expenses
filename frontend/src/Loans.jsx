import { Fragment, useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { money, nice, iso, sum } from './utils'

const today = () => iso(new Date())

function LoanForm({ loan, users, me, onClose, onSave }) {
  const [f, setF] = useState(loan ?? { direction: 'lent', counterparty: '', amount: '', description: '', loan_date: today(), due_date: '', user_id: me })
  const set = name => e => setF({ ...f, [name]: e.target.value })
  const submit = e => {
    e.preventDefault()
    onSave({ direction: f.direction, counterparty: f.counterparty.trim(), amount: +f.amount, description: f.description,
      loan_date: f.loan_date, due_date: f.due_date || null, user_id: +f.user_id })
  }
  return (
    <>
      <div className="veil" onClick={onClose} />
      <form className="drawer" role="dialog" aria-label="Loan details" onSubmit={submit} onKeyDown={e => e.key === 'Escape' && onClose()}>
        <div className="row" style={{ border: 0 }}><h2>{loan ? 'Edit record' : 'Add record'}</h2><button type="button" onClick={onClose} aria-label="Close">✕</button></div>
        <label>Type<select name="direction" value={f.direction} onChange={set('direction')}><option value="lent">I lent money</option><option value="borrowed">I borrowed money</option></select></label>
        <label>{f.direction === 'lent' ? 'Lent to' : 'Borrowed from'}<input name="counterparty" required maxLength="80" autoFocus value={f.counterparty} onChange={set('counterparty')} /></label>
        <label>Amount (SGD)<input name="amount" type="number" step="0.01" min="0.01" required value={f.amount} onChange={set('amount')} /></label>
        <div className="two">
          <label>Date<input name="loan_date" type="date" required value={f.loan_date} onChange={set('loan_date')} /></label>
          <label>Due date (optional)<input name="due_date" type="date" min={f.loan_date} value={f.due_date || ''} onChange={set('due_date')} /></label>
        </div>
        <label>Household member<select name="user_id" value={f.user_id} onChange={set('user_id')}>{users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
        <label>Note<input name="description" maxLength="250" value={f.description} onChange={set('description')} /></label>
        <button className="btn primary">Save</button>
      </form>
    </>
  )
}

function Repay({ loan, onAdd, onRemove }) {
  const [amount, setAmount] = useState(loan.left.toFixed(2))
  const [date, setDate] = useState(today())
  return (
    <div>
      {loan.repayments.map(r => (
        <div className="row" key={r.id}><span>{nice(r.paid_date)}</span><span className="num">{money(r.amount)} <button aria-label="Remove repayment" onClick={() => onRemove(r)}>✕</button></span></div>
      ))}
      {loan.left > 0 && (
        <form className="tools" style={{ marginTop: 8 }} onSubmit={e => { e.preventDefault(); onAdd({ amount: +amount, paid_date: date }) }}>
          <input name="repay" type="number" step="0.01" min="0.01" max={loan.left.toFixed(2)} required value={amount} onChange={e => setAmount(e.target.value)} aria-label="Repayment amount" />
          <input type="date" required value={date} onChange={e => setDate(e.target.value)} aria-label="Repayment date" style={{ width: 'auto' }} />
          <button className="btn primary">Record repayment</button>
        </form>
      )}
    </div>
  )
}

export default function Loans({ users, me, person, nameOf, notify, onDataChange }) {
  const [loans, setLoans] = useState(null)
  const [error, setError] = useState('')
  const [form, setForm] = useState(null)
  const [open, setOpen] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [show, setShow] = useState('open')
  const [query, setQuery] = useState('')

  const load = useCallback(() => api('GET', '/loans').then(list => { setLoans(list); setError('') }).catch(e => setError(e.message)), [])
  useEffect(() => { load() }, [load])

  const run = async (method, path, body, message) => {
    try { await api(method, path, body); notify(message) } catch (e) { notify(e.message) }
    await load()
    if (onDataChange) await onDataChange()
  }

  if (!loans) return <div className="card">{error ? <p className="error">{error} Restart the API with the new main.py.</p> : 'Loading…'}</div>

  const all = loans.filter(l => !person || l.user_id === person).map(l => {
    const paid = sum(l.repayments.map(r => ({ amount: +r.amount })))
    const left = Math.max(0, Math.round((l.amount - paid) * 100) / 100)
    return { ...l, paid, left, overdue: left > 0 && l.due_date && l.due_date < today() }
  })
  const owed = direction => all.filter(l => l.direction === direction).reduce((t, l) => t + l.left, 0)
  const net = owed('lent') - owed('borrowed')
  const list = all.filter(l => (show === 'all' || (show === 'open' ? l.left > 0 : l.direction === show && l.left > 0))
    && `${l.counterparty} ${l.description}`.toLowerCase().includes(query.toLowerCase()))

  // Net position with each person or bank
  const people = Object.values(all.filter(l => l.left > 0).reduce((map, l) => {
    const key = l.counterparty.trim().toLowerCase()
    map[key] ||= { name: l.counterparty, net: 0 }
    map[key].net += l.direction === 'lent' ? l.left : -l.left
    return map
  }, {})).sort((x, y) => Math.abs(y.net) - Math.abs(x.net))

  return (
    <>
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
        {[['Others owe you', money(owed('lent')), '--in'], ['You owe others', money(owed('borrowed')), '--out'],
          ['Net position', money(net), '--brand'], ['Overdue', String(all.filter(l => l.overdue).length), '--warn']].map(([name, value, colour]) => (
          <div className="card kpi" key={name} style={{ '--c': `var(${colour})` }}><small><i />{name}</small><b>{value}</b></div>
        ))}
      </div>
      <div className="records">
        <div className="card">
          <div className="tools">
            <input placeholder="Search name or note" aria-label="Search" value={query} onChange={e => setQuery(e.target.value)} />
            <select aria-label="Show" value={show} onChange={e => setShow(e.target.value)}>
              <option value="open">Still open</option><option value="lent">Owed to you</option><option value="borrowed">You owe</option><option value="all">All, including settled</option>
            </select>
            <button className="btn primary" id="add-loan" onClick={() => setForm({})}>＋ Add record</button>
          </div>
          {list.length === 0 ? <p className="sub">Nothing to show. Add a record when you lend or borrow money.</p> : list.map(l => (
            <Fragment key={l.id}>
              <div className="lim" data-loan={l.counterparty} style={{ cursor: 'default' }}>
                <div>
                  <span><b>{l.counterparty}</b> <span className="tag" style={{ '--c': l.direction === 'lent' ? '#0f9f74' : '#ec4d68' }}>{l.direction === 'lent' ? 'Lent' : 'Borrowed'}</span></span>
                  <span className="num">{l.left > 0 ? `${money(l.left)} left of ${money(+l.amount)}` : `Settled, ${money(+l.amount)}`}</span>
                </div>
                <div className="track"><i style={{ width: `${Math.min(l.paid / l.amount, 1) * 100}%`, background: 'var(--brand)' }} /></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                  <small style={{ color: l.overdue ? 'var(--out)' : 'var(--mute)' }}>
                    {nameOf(l.user_id)} · {nice(l.loan_date)}{l.due_date ? ` · ${l.overdue ? 'overdue since' : 'due'} ${nice(l.due_date)}` : ''}{l.description ? ` · ${l.description}` : ''}
                  </small>
                  <span style={{ display: 'flex', gap: 6 }}>
                    <button className="btn" onClick={() => setOpen(open === l.id ? null : l.id)}>Repayments ({l.repayments.length})</button>
                    <button className="btn" onClick={() => setForm(l)}>Edit</button>
                    <button className="btn" onClick={() => {
                      if (confirm !== l.id) return setConfirm(l.id)
                      setConfirm(null); run('DELETE', `/loans/${l.id}`, undefined, 'Record deleted')
                    }}>{confirm === l.id ? 'Confirm delete' : 'Delete'}</button>
                  </span>
                </div>
              </div>
              {open === l.id && <Repay key={`${l.id}-${l.left}`} loan={l}
                onAdd={body => run('POST', `/loans/${l.id}/repayments`, body, 'Repayment recorded')}
                onRemove={r => run('DELETE', `/repayments/${r.id}`, undefined, 'Repayment removed')} />}
            </Fragment>
          ))}
        </div>
        <aside className="card">
          <h2>By person</h2><p className="sub">Open balances, netted</p>
          {people.length ? people.map(p => (
            <div className="row" key={p.name}><div>{p.name}<small>{p.net > 0 ? 'owes you' : p.net < 0 ? 'you owe' : 'even'}</small></div>
              <span className="num" style={{ color: p.net >= 0 ? 'var(--in)' : 'var(--out)' }}>{money(Math.abs(p.net))}</span></div>
          )) : <p className="sub">No open balances.</p>}
        </aside>
      </div>
      {form && <LoanForm loan={form.id ? form : null} users={users} me={me} onClose={() => setForm(null)}
        onSave={body => { setForm(null); run(form.id ? 'PUT' : 'POST', form.id ? `/loans/${form.id}` : '/loans', body, 'Saved') }} />}
    </>
  )
}