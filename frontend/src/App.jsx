// import { useCallback, useEffect, useRef, useState } from 'react'
// import { api, login, hasToken, setToken, whenExpired } from './api_v1'
// import { KINDS, NAMES } from './config'
// import { preset, addMonths } from './utils'
// import DatePicker from './DatePicker'
// import Drawer from './Drawer'
// import Overview from './Overview'
// import Records from './Records'
// import Analytics from './Analytics'
// import Limits from './Limits'

// const PAGES = [['overview', 'Overview', '◎'], ['expense', 'Expenses', '▤'], ['income', 'Income', '＋'],
//   ['investment', 'Investments', '↗'], ['analytics', 'Analytics', '∿'], ['limits', 'Limits', '◔']]

// function Login({ onDone }) {
//   const [error, setError] = useState('')
//   const submit = async e => {
//     e.preventDefault()
//     try { await login(new FormData(e.target)); onDone() } catch (err) { setError(err.message) }
//   }
//   return (
//     <div className="login">
//       <form className="card" onSubmit={submit}>
//         <h2 style={{ fontSize: 24 }}>Family Finance</h2><p className="sub">Sign in to see your household money.</p>
//         <input name="username" placeholder="Username" aria-label="Username" required />
//         <input name="password" type="password" placeholder="Password" aria-label="Password" required />
//         <button className="btn primary">Sign in</button>
//         {error && <p className="error">{error}</p>}
//       </form>
//     </div>
//   )
// }

// export default function App() {
//   const [signedIn, setSignedIn] = useState(hasToken)
//   const [data, setData] = useState(null)
//   const [error, setError] = useState('')
//   const [page, setPage] = useState({ name: 'overview', filter: '', key: 0 })
//   const [range, setRange] = useState(() => preset('This month'))
//   const [person, setPerson] = useState(0)
//   const [drawer, setDrawer] = useState(null)
//   const [toast, setToast] = useState(null)
//   const [, setTheme] = useState('light')
//   const timer = useRef()

//   const load = useCallback(async () => {
//     const [users, expense, income, investment, budgets] = await Promise.all(
//       ['/users', '/expenses', '/incomes', '/investments', '/budgets'].map(p => api('GET', p)))
//     setData({
//       // users: users.map(u => ({ ...u, name: NAMES[u.username] || u.username })),
//       users: users.map(u => ({
//         ...u,
//         name: u.username.charAt(0).toUpperCase() + u.username.slice(1).toLowerCase()
//       })),
//       records: { expense, income, investment },
//       budgets: Object.fromEntries(budgets.map(b => [b.category, +b.monthly_limit])),
//     })
//     setError('')
//   }, [])

//   useEffect(() => { whenExpired(() => { setSignedIn(false); setData(null) }) }, [])
//   useEffect(() => { if (signedIn) load().catch(e => setError(e.message)) }, [signedIn, load])

//   const notify = (message, undo) => {
//     clearTimeout(timer.current)
//     setToast({ message, undo })
//     timer.current = setTimeout(() => setToast(null), undo ? 8000 : 4000)
//   }
//   /** Run changes against the API, reload, then report what happened. */
//   const run = async (work, message, undo) => {
//     try { await work() } catch (e) { message = e.message; undo = null }
//     await load().catch(() => {})
//     notify(message, undo)
//   }

//   if (!signedIn) return <Login onDone={() => setSignedIn(true)} />
//   if (!data) return (
//     <div className="login"><div className="card">
//       {error ? <><p className="error">{error} Check that the API was started with <code>main:app</code>.</p>
//         <button className="btn" onClick={() => location.reload()}>Reload</button></> : 'Loading your records…'}
//     </div></div>
//   )

//   const { users, records, budgets } = data
//   let me = null
//   try { me = sessionStorage.getItem('me') } catch { /* private mode */ }
//   const myId = users.find(u => u.username === me)?.id || users[0]?.id
//   const nameOf = id => users.find(u => u.id === id)?.name || 'Unknown'
//   const go = (name, filter = '') => { setPage(p => ({ name, filter, key: p.key + 1 })); window.scrollTo(0, 0) }
//   const kind = KINDS[page.name] ? page.name : 'expense'
//   const shared = { data: records, budgets, range, person, users, nameOf }

//   const save = (targetKind, row, payload, repeat) => {
//     const { path, date } = KINDS[targetKind]
//     setDrawer(null)
//     run(async () => {
//       if (row) return api('PUT', `${path}/${row.id}`, payload)
//       for (let i = 0; i < repeat; i++) await api('POST', path, { ...payload, [date]: addMonths(payload[date], i) })
//     }, row ? 'Changes saved' : `Saved ${targetKind}`)
//   }
//   const bodyOf = r => { const { id, ...rest } = r.raw; return rest }
//   const remove = picked => {
//     const { path } = KINDS[page.name], removed = []
//     run(async () => { for (const r of picked) { await api('DELETE', `${path}/${r.id}`); removed.push(bodyOf(r)) } },
//       `Deleted ${picked.length} record${picked.length > 1 ? 's' : ''}`,
//       () => run(async () => { for (const body of removed) await api('POST', path, body) }, 'Restored'))
//   }
//   const change = (picked, patch) => {
//     const { path } = KINDS[page.name]
//     run(async () => { for (const r of picked) await api('PUT', `${path}/${r.id}`, { ...bodyOf(r), ...patch }) }, `Updated ${picked.length} records`)
//   }
//   const flipTheme = () => {
//     const root = document.documentElement
//     root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
//     setTheme(root.dataset.theme)
//   }

//   return (
//     <div className="shell">
//       <aside>
//         <div className="logo">Family Finance</div>
//         <nav>{PAGES.map(([key, label, icon]) => (
//           <button key={key} data-page={key} className={key === page.name ? 'on' : ''} onClick={() => go(key)}><span aria-hidden="true">{icon}</span>{label}</button>
//         ))}</nav>
//         <div className="foot">
//           <button onClick={flipTheme}>Light or dark</button>
//           <span>Signed in as {NAMES[me] || me}</span>
//           <button onClick={() => { setToken(null); setSignedIn(false); setData(null) }}>Log out</button>
//         </div>
//       </aside>
//       <main>
//         <div className="top">
//           <h1>{PAGES.find(p => p[0] === page.name)[1]}</h1>
//           <div className="seg" role="group" aria-label="Person">
//             {[{ id: 0, name: 'Both' }, ...users].map(u => <button key={u.id} data-person={u.id} className={u.id === person ? 'on' : ''} onClick={() => setPerson(u.id)}>{u.name}</button>)}
//           </div>
//           <DatePicker range={range} onChange={setRange} />
//           <button className="btn primary" id="add" onClick={() => setDrawer({ kind })}>＋ Add {kind}</button>
//         </div>
//         {page.name === 'overview' && <Overview {...shared} go={go} />}
//         {KINDS[page.name] && <Records key={`${page.key}-${range}-${person}`} kind={page.name} {...shared} initialFilter={page.filter}
//           onEdit={row => setDrawer({ kind: page.name, row })} onDelete={remove} onChange={change} />}
//         {page.name === 'analytics' && <Analytics {...shared} openDay={d => { setRange([d, d]); go('expense') }} />}
//         {page.name === 'limits' && <Limits {...shared} onSave={items => run(() => api('PUT', '/budgets', items), 'Limits saved')} />}
//       </main>
//       {drawer && <Drawer {...drawer} users={users} me={myId} onClose={() => setDrawer(null)} onSave={(p, n) => save(drawer.kind, drawer.row, p, n)} />}
//       {toast && <div className="toast" role="status">{toast.message}{toast.undo && <button onClick={() => { setToast(null); toast.undo() }}>Undo</button>}</div>}
//     </div>
//   )
// }


import { useCallback, useEffect, useRef, useState } from 'react'
import { api, login, hasToken, setToken, whenExpired } from './api'
import { KINDS, NAMES } from './config'
import { preset, addMonths } from './utils'
import DatePicker from './DatePicker'
import Drawer from './Drawer'
import Overview from './Overview'
import Records from './Records'
import Analytics from './Analytics'
import Limits from './Limits'
import Loans from './Loans'

const PAGES = [['overview', 'Overview', '◎'], ['expense', 'Expenses', '▤'], ['income', 'Income', '＋'],
  ['investment', 'Investments', '↗'], ['loans', 'Lend & borrow', '⇄'],
  ['analytics', 'Analytics', '∿'], ['limits', 'Limits', '◔']]

function Login({ onDone }) {
  const [error, setError] = useState('')
  const submit = async e => {
    e.preventDefault()
    try { await login(new FormData(e.target)); onDone() } catch (err) { setError(err.message) }
  }
  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <h2 style={{ fontSize: 24 }}>Family Finance</h2><p className="sub">Sign in to see your household money.</p>
        <input name="username" placeholder="Username" aria-label="Username" required />
        <input name="password" type="password" placeholder="Password" aria-label="Password" required />
        <button className="btn primary">Sign in</button>
        {error && <p className="error">{error}</p>}
      </form>
    </div>
  )
}

export default function App() {
  const [signedIn, setSignedIn] = useState(hasToken)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [page, setPage] = useState({ name: 'overview', filter: '', key: 0 })
  const [range, setRange] = useState(() => preset('This month'))
  const [person, setPerson] = useState(0)
  const [drawer, setDrawer] = useState(null)
  const [toast, setToast] = useState(null)
  const [, setTheme] = useState('light')
  const timer = useRef()

  const load = useCallback(async () => {
    const [users, expense, income, investment, budgets, loans] = await Promise.all(
      ['/users', '/expenses', '/incomes', '/investments', '/budgets', '/loans'].map(p => api('GET', p)))
    setData({
      // users: users.map(u => ({ ...u, name: NAMES[u.username] || u.username })),
      users: users.map(u => ({
        ...u,
        name: u.username.charAt(0).toUpperCase() + u.username.slice(1).toLowerCase()
      })),
      records: { expense, income, investment },
      loans,
      budgets: Object.fromEntries(budgets.map(b => [b.category, +b.monthly_limit])),
    })
    setError('')
  }, [])

  useEffect(() => { whenExpired(() => { setSignedIn(false); setData(null) }) }, [])
  useEffect(() => { if (signedIn) load().catch(e => setError(e.message)) }, [signedIn, load])

  const notify = (message, undo) => {
    clearTimeout(timer.current)
    setToast({ message, undo })
    timer.current = setTimeout(() => setToast(null), undo ? 8000 : 4000)
  }
  /** Run changes against the API, reload, then report what happened. */
  const run = async (work, message, undo) => {
    try { await work() } catch (e) { message = e.message; undo = null }
    await load().catch(() => {})
    notify(message, undo)
  }

  if (!signedIn) return <Login onDone={() => setSignedIn(true)} />
  if (!data) return (
    <div className="login"><div className="card">
      {error ? <><p className="error">{error} Check that the API was started with <code>main:app</code>.</p>
        <button className="btn" onClick={() => location.reload()}>Reload</button></> : 'Loading your records…'}
    </div></div>
  )

  const { users, records, budgets, loans } = data
  let me = null
  try { me = sessionStorage.getItem('me') } catch { /* private mode */ }
  const myId = users.find(u => u.username === me)?.id || users[0]?.id
  const nameOf = id => users.find(u => u.id === id)?.name || 'Unknown'
  const go = (name, filter = '') => { setPage(p => ({ name, filter, key: p.key + 1 })); window.scrollTo(0, 0) }
  const kind = KINDS[page.name] ? page.name : 'expense'
  const shared = { data: records, budgets, range, person, users, nameOf, loans }

  const save = (targetKind, row, payload, repeat) => {
    const { path, date } = KINDS[targetKind]
    setDrawer(null)
    run(async () => {
      if (row) return api('PUT', `${path}/${row.id}`, payload)
      for (let i = 0; i < repeat; i++) await api('POST', path, { ...payload, [date]: addMonths(payload[date], i) })
    }, row ? 'Changes saved' : `Saved ${targetKind}`)
  }
  const bodyOf = r => { const { id, ...rest } = r.raw; return rest }
  const remove = picked => {
    const { path } = KINDS[page.name], removed = []
    run(async () => { for (const r of picked) { await api('DELETE', `${path}/${r.id}`); removed.push(bodyOf(r)) } },
      `Deleted ${picked.length} record${picked.length > 1 ? 's' : ''}`,
      () => run(async () => { for (const body of removed) await api('POST', path, body) }, 'Restored'))
  }
  const change = (picked, patch) => {
    const { path } = KINDS[page.name]
    run(async () => { for (const r of picked) await api('PUT', `${path}/${r.id}`, { ...bodyOf(r), ...patch }) }, `Updated ${picked.length} records`)
  }
  const flipTheme = () => {
    const root = document.documentElement
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
    setTheme(root.dataset.theme)
  }

  return (
    <div className="shell">
      <aside>
        <div className="logo">Family Finance</div>
        <nav>{PAGES.map(([key, label, icon]) => (
          <button key={key} data-page={key} className={key === page.name ? 'on' : ''} onClick={() => go(key)}><span aria-hidden="true">{icon}</span>{label}</button>
        ))}</nav>
        <div className="foot">
          <button onClick={flipTheme}>Light or dark</button>
          <span>Signed in as {NAMES[me] || me}</span>
          <button onClick={() => { setToken(null); setSignedIn(false); setData(null) }}>Log out</button>
        </div>
      </aside>
      <main>
        <div className="top">
          <h1>{PAGES.find(p => p[0] === page.name)[1]}</h1>
          <div className="seg" role="group" aria-label="Person">
            {[{ id: 0, name: 'Both' }, ...users].map(u => <button key={u.id} data-person={u.id} className={u.id === person ? 'on' : ''} onClick={() => setPerson(u.id)}>{u.name}</button>)}
          </div>
          {page.name !== 'loans' && <>
            <DatePicker range={range} onChange={setRange} />
            <button className="btn primary" id="add" onClick={() => setDrawer({ kind })}>＋ Add {kind}</button>
          </>}
        </div>
        {page.name === 'overview' && <Overview {...shared} go={go} />}
        {KINDS[page.name] && <Records key={`${page.key}-${range}-${person}`} kind={page.name} {...shared} initialFilter={page.filter}
          onEdit={row => setDrawer({ kind: page.name, row })} onDelete={remove} onChange={change} />}
        {page.name === 'analytics' && <Analytics {...shared} openDay={d => { setRange([d, d]); go('expense') }} />}
        {page.name === 'loans' && <Loans users={users} me={myId} person={person} nameOf={nameOf} notify={notify} onDataChange={load} />}
        {page.name === 'limits' && <Limits {...shared} onSave={items => run(() => api('PUT', '/budgets', items), 'Limits saved')} />}
      </main>
      {drawer && <Drawer {...drawer} users={users} me={myId} onClose={() => setDrawer(null)} onSave={(p, n) => save(drawer.kind, drawer.row, p, n)} />}
      {toast && <div className="toast" role="status">{toast.message}{toast.undo && <button onClick={() => { setToast(null); toast.undo() }}>Undo</button>}</div>}
    </div>
  )
}
