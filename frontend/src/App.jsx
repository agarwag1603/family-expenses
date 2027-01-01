import { useCallback, useEffect, useRef, useState } from 'react'
import { api, login, register, updateAccount, addMember, updateMember, removeMember, forgotPassword, resetPassword, hasToken, setToken, whenExpired } from './api'
import { KINDS } from './config'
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

const readResetToken = () => new URLSearchParams(window.location.hash.slice(1)).get('reset')

// Landing page and glass styling. Colours come from the theme variables in styles.css.
const STYLES = `
/* ---------- landing page ---------- */
.login.landing{grid-template-columns:minmax(0,520px) minmax(0,400px);justify-content:center;align-content:center;align-items:center;gap:72px;padding:40px 24px;
  background-image:radial-gradient(52% 60% at 8% 0%,color-mix(in srgb,var(--brand) 22%,transparent),transparent 70%),
    radial-gradient(45% 55% at 100% 12%,color-mix(in srgb,var(--in) 18%,transparent),transparent 70%),
    radial-gradient(circle,color-mix(in srgb,var(--ink) 11%,transparent) 1px,transparent 1.5px);
  background-size:auto,auto,22px 22px}
.login.landing::after{display:none}
.landing form.card{width:100%;background:color-mix(in srgb,var(--card) 80%,transparent);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);
  border-color:color-mix(in srgb,var(--card) 60%,var(--line));box-shadow:0 30px 70px -30px color-mix(in srgb,var(--brand) 55%,transparent),inset 0 1px 0 color-mix(in srgb,#fff 35%,transparent)}
.hero h1{font-size:clamp(30px,3.6vw,46px);line-height:1.12;letter-spacing:-.035em;font-weight:800}
.hero h1 span{background:linear-gradient(100deg,var(--brand),var(--in));-webkit-background-clip:text;background-clip:text;color:transparent}
.hero>p{color:var(--mute);font-size:15.5px;margin:16px 0 26px;max-width:46ch}
.hero ul{list-style:none;display:grid;gap:12px}
.hero li{display:flex;gap:14px;align-items:center;padding:13px 16px;border-radius:16px;border:1px solid var(--line);
  background:color-mix(in srgb,var(--card) 62%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.hero li>i{display:grid;place-items:center;width:40px;height:40px;flex:none;border-radius:12px;color:var(--c);background:color-mix(in srgb,var(--c) 15%,transparent)}
.hero li small{display:block;color:var(--mute)}
.landing form .tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:13px;background:var(--bg);border:1px solid var(--line)}
.landing form .tabs button[type=button]{border:0;padding:8px;border-radius:10px;color:var(--mute);text-decoration:none}
.landing form .tabs button[type=button][aria-pressed=true]{background:var(--card);color:var(--brand);box-shadow:0 2px 8px -3px rgba(30,32,80,.3)}
.landing form .hint{color:var(--mute);font-size:12px;margin-top:-4px}
@media(max-width:900px){.login.landing{grid-template-columns:minmax(0,420px);gap:24px;padding:24px 14px}.hero{text-align:center}.hero>p{margin:10px auto 0}.hero ul{display:none}}

/* ---------- glass: side bar, top bar, buttons and tiles ---------- */
.shell{background:radial-gradient(40% 45% at 85% 0%,color-mix(in srgb,var(--brand) 17%,transparent),transparent 70%),
  radial-gradient(35% 45% at 25% 55%,color-mix(in srgb,var(--in) 11%,transparent),transparent 70%),
  radial-gradient(40% 45% at 100% 100%,color-mix(in srgb,var(--inv) 13%,transparent),transparent 70%);background-attachment:fixed}
.shell>aside{background:linear-gradient(165deg,color-mix(in srgb,var(--brand) 30%,transparent),transparent 38%,color-mix(in srgb,var(--in) 14%,transparent)),
  color-mix(in srgb,var(--side) 90%,transparent);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);
  box-shadow:inset -1px 0 0 rgba(255,255,255,.09)}
.shell>aside nav button{border:1px solid transparent;transition:background .18s,border-color .18s,transform .18s}
.shell>aside nav button:hover{background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.14);transform:translateX(2px)}
.shell>aside nav button.on{background:linear-gradient(135deg,color-mix(in srgb,var(--brand) 92%,#fff),color-mix(in srgb,var(--brand) 72%,transparent));
  border-color:rgba(255,255,255,.24);box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 10px 22px -12px var(--brand)}
.shell>aside .foot{gap:4px;padding:10px 8px;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);box-shadow:inset 0 1px 0 rgba(255,255,255,.08)}
.shell>aside .foot>button,.shell>aside .foot>span{padding:6px 8px;border-radius:10px}
.shell>aside .foot>button:hover{background:rgba(255,255,255,.09)}
.shell main .btn,.shell main .seg,.shell main .kpi.card{-webkit-backdrop-filter:blur(12px) saturate(1.5);backdrop-filter:blur(12px) saturate(1.5)}
.shell main .card{background:linear-gradient(145deg,color-mix(in srgb,var(--card) 92%,transparent),color-mix(in srgb,var(--card) 70%,transparent));
  border-color:color-mix(in srgb,var(--brand) 13%,var(--line))}
.shell main .btn,.shell main .seg{background:linear-gradient(180deg,color-mix(in srgb,var(--card) 88%,transparent),color-mix(in srgb,var(--card) 52%,transparent));
  border-color:color-mix(in srgb,var(--brand) 20%,var(--line));box-shadow:inset 0 1px 0 color-mix(in srgb,#fff 30%,transparent),0 6px 16px -10px color-mix(in srgb,var(--brand) 60%,transparent)}
.shell main .btn{transition:transform .15s,box-shadow .15s,border-color .15s}
.shell main .btn:not(:disabled):hover{transform:translateY(-1px);border-color:var(--brand)}
.shell main .btn.primary{background:linear-gradient(180deg,color-mix(in srgb,var(--brand) 86%,#fff),color-mix(in srgb,var(--brand) 92%,transparent));
  border-color:color-mix(in srgb,#fff 28%,var(--brand));box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 12px 24px -12px var(--brand)}
.shell main .btn.danger{background:var(--out);border-color:var(--out)}
.shell main .seg button.on{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--brand) 28%,transparent)}
.shell main .kpi.card{position:relative;overflow:hidden;transition:transform .18s,box-shadow .18s}
.shell main .kpi.card::after{content:'';position:absolute;width:90px;height:90px;right:-34px;top:-34px;border-radius:50%;background:color-mix(in srgb,var(--c) 20%,transparent);pointer-events:none}
.shell main .kpi.card:hover{transform:translateY(-2px);box-shadow:0 16px 32px -18px color-mix(in srgb,var(--c) 75%,transparent)}
.shell main .panel.active{background:var(--card)}
/* the top bar stays in reach while scrolling; its blur sits on ::before so the date picker can still cover the screen */
@media(min-width:761px){
  .shell main .top{position:sticky;top:0;z-index:20;margin:-12px -12px 8px;padding:12px}
  .shell main .top::before{content:'';position:absolute;inset:0;z-index:-1;border-radius:0 0 18px 18px;border:1px solid color-mix(in srgb,var(--brand) 12%,var(--line));border-top:0;
    background:color-mix(in srgb,var(--bg) 68%,transparent);-webkit-backdrop-filter:blur(16px) saturate(1.5);backdrop-filter:blur(16px) saturate(1.5)}
}
@media(min-width:1101px){.shell main .panel{top:86px;max-height:calc(100vh - 104px)}}
@media(max-width:760px){.shell>aside{background:color-mix(in srgb,var(--side) 80%,transparent);border-radius:18px 18px 0 0;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)}
  .shell>aside nav button{border-width:0}.shell>aside nav button:hover{transform:none}}
@media(prefers-reduced-transparency:reduce){.shell>aside{background:var(--side)}.shell main .card,.landing form.card{background:var(--card)}}
`

const HEADINGS = {
  signin: ['Sign in to see your household money.', 'Sign in'],
  signup: ['Create an account for your household.', 'Sign up'],
  forgot: ['We will email you a link to reset your password.', 'Send reset link'],
  reset: ['Choose a new password.', 'Save new password'],
}

function Login({ onDone, resetToken, onResetDone }) {
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [chosen, setMode] = useState('signin')
  const mode = resetToken ? 'reset' : chosen
  const choosing = mode === 'signup' || mode === 'reset'
  const show = next => { setMode(next); setError(''); setMessage('') }
  const submit = async e => {
    e.preventDefault()
    const form = new FormData(e.target)
    setError(''); setMessage('')
    if (choosing && form.get('password') !== form.get('confirm')) return setError('The passwords do not match.')
    try {
      if (mode === 'forgot') setMessage((await forgotPassword(form.get('email'))).message)
      else if (mode === 'reset') {
        const { message: done } = await resetPassword(resetToken, form.get('password'))
        setToken(null)
        onResetDone()
        setMode('signin')
        setMessage(done)
      } else {
        if (mode === 'signup') await register({ name: form.get('name'), email: form.get('email'), password: form.get('password') })
        else await login(form)
        onDone()
      }
    } catch (err) { setError(err.message) }
  }
  return (
    <div className="login landing">
      <style>{STYLES}</style>
      <section className="hero">
        <h1>Your household money, <span>in one clear view.</span></h1>
        <p>Record what comes in and what goes out, and see who spent what, together with the people you live with.</p>
        <ul>
          {FEATURES.map(([icon, colour, title, text]) => (
            <li key={title}><i style={{ '--c': `var(${colour})` }}><Icon name={icon} /></i><div><b>{title}</b><small>{text}</small></div></li>
          ))}
        </ul>
      </section>
      <form className="card" onSubmit={submit} key={mode}>
        <h2 style={{ fontSize: 24 }}>Family Finance</h2>
        <p className="sub">{HEADINGS[mode][0]}</p>
        {(mode === 'signin' || mode === 'signup') && <div className="tabs" role="group" aria-label="Sign in or sign up">
          <button type="button" aria-pressed={mode === 'signin'} onClick={() => show('signin')}>Log in</button>
          <button type="button" aria-pressed={mode === 'signup'} onClick={() => show('signup')}>New account</button>
        </div>}
        {mode === 'signin' && <input name="username" placeholder="Email" aria-label="Email" autoComplete="username" required />}
        {mode === 'signup' && <input name="name" placeholder="Your name" aria-label="Your name" maxLength="80" required />}
        {(mode === 'signup' || mode === 'forgot') && <input name="email" type="email" placeholder="Email" aria-label="Email" required />}
        {mode !== 'forgot' && <input name="password" type="password" placeholder={mode === 'reset' ? 'New password' : 'Password'} aria-label="Password" required minLength={choosing ? 8 : undefined} maxLength="128" />}
        {choosing && <input name="confirm" type="password" placeholder="Confirm password" aria-label="Confirm password" required />}
        {choosing && <p className="hint">Use at least 8 characters.</p>}
        <button className="btn primary">{HEADINGS[mode][1]}</button>
        {error && <p className="error">{error}</p>}
        {message && <p role="status">{message}</p>}
        {mode === 'signin' && <button type="button" onClick={() => show('forgot')}>Forgot password?</button>}
        {(mode === 'forgot' || mode === 'reset') && <button type="button" onClick={() => { onResetDone(); show('signin') }}>Back to sign in</button>}
      </form>
    </div>
  )
}

/** Accounts made before email sign-in are asked for an email once. */
function AddEmail({ me, onDone, onSignOut }) {
  const [error, setError] = useState('')
  const submit = async e => {
    e.preventDefault()
    const form = new FormData(e.target)
    try {
      await updateAccount({ name: me.name, email: form.get('email'), current_password: form.get('password') })
      await onDone()
    } catch (err) { setError(err.message) }
  }
  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <h2 style={{ fontSize: 24 }}>Add your email</h2>
        <p className="sub">Hello {me.name}. From now on you sign in with your email.</p>
        <input name="email" type="email" placeholder="Email" aria-label="Email" required />
        <input name="password" type="password" placeholder="Current password" aria-label="Current password" required />
        <button className="btn primary">Save email</button>
        {error && <p className="error">{error}</p>}
        <button type="button" onClick={onSignOut}>Log out</button>
      </form>
    </div>
  )
}

// Line icons that take the colour of the text around them
const ICONS = {
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c0-4 4-6 8-6s8 2 8 6',
  profile: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6M6.2 18.5c1-2.3 3.3-3.5 5.8-3.5s4.8 1.2 5.8 3.5',
  group: 'M9 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M2 20c0-3.6 3.5-5.5 7-5.5s7 1.9 7 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.8c2.4.6 4 2.4 4 5.2',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 12h.01',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
}
const Icon = ({ name }) => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}>
    <path d={ICONS[name]} />
  </svg>
)
const FEATURES = [
  ['chart', '--brand', 'Everything in one place', 'Expenses, income, investments, and money lent or borrowed.'],
  ['group', '--in', 'Made for households', 'Add members and co-owners, then filter by person.'],
  ['target', '--warn', 'Stay within limits', 'Set monthly limits and follow your trends.'],
]
const FOOT_ROW = { display: 'flex', alignItems: 'center', gap: 10 }

function ThemeToggle({ dark, onToggle }) {
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Dark mode" onClick={onToggle} style={FOOT_ROW}>
      <Icon name={dark ? 'moon' : 'sun'} />{dark ? 'Dark' : 'Light'}
      <span aria-hidden="true" style={{ marginLeft: 'auto', width: 34, height: 19, borderRadius: 10, padding: 2, background: dark ? 'var(--brand)' : 'rgba(128,128,160,.5)', transition: 'background .2s' }}>
        <span style={{ display: 'block', width: 15, height: 15, borderRadius: '50%', background: '#fff', transform: dark ? 'translateX(15px)' : 'none', transition: 'transform .2s' }} />
      </span>
    </button>
  )
}

function Panel({ title, onClose, onSubmit, children }) {
  return (
    <>
      <div className="veil" onClick={onClose} />
      <form className="drawer" role="dialog" aria-label={title} onSubmit={onSubmit} onKeyDown={e => e.key === 'Escape' && onClose()}>
        <div className="row" style={{ border: 0 }}><h2>{title}</h2><button type="button" onClick={onClose} aria-label="Close">✕</button></div>
        {children}
      </form>
    </>
  )
}

function Account({ me, onClose, onSaved }) {
  const [error, setError] = useState('')
  const submit = async e => {
    e.preventDefault()
    const form = new FormData(e.target)
    const password = form.get('new_password')
    if (password !== form.get('confirm')) return setError('The new passwords do not match.')
    try {
      await updateAccount({ name: form.get('name'), email: form.get('email'), current_password: form.get('current_password'), new_password: password || null })
      onSaved()
    } catch (err) { setError(err.message) }
  }
  return (
    <Panel title="My account" onClose={onClose} onSubmit={submit}>
      <label>Name<input name="name" defaultValue={me.name} maxLength="80" required autoFocus /></label>
      <label>Email<input name="email" type="email" defaultValue={me.email} required /></label>
      <label>Current password<input name="current_password" type="password" required /></label>
      <label>New password (leave blank to keep)<input name="new_password" type="password" minLength="8" maxLength="128" /></label>
      <label>Confirm new password<input name="confirm" type="password" /></label>
      <button className="btn primary">Save</button>
      {error && <p className="error">{error}</p>}
    </Panel>
  )
}

function Members({ members, me, canManage, onClose, onChanged }) {
  const [editing, setEditing] = useState(null)
  const [version, setVersion] = useState(0) // a new key clears the form after each save
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const attempt = async work => {
    setError(''); setNotice('')
    try {
      setNotice((await work())?.notice || '')
      await onChanged()
      setEditing(null)
      setVersion(v => v + 1)
    } catch (err) { setError(err.message) }
  }
  const submit = e => {
    e.preventDefault()
    const form = new FormData(e.target)
    const body = { name: form.get('name'), email: form.get('email') || null, password: form.get('password') || null, role: form.get('role') }
    attempt(() => editing ? updateMember(editing.id, body) : addMember(body))
  }
  const remove = m => {
    if (window.confirm(`Remove ${m.username}? Their past records are kept, and they can no longer sign in.`)) attempt(() => removeMember(m.id))
  }
  return (
    <Panel title="Members" onClose={onClose} onSubmit={submit}>
      {members.filter(m => !m.removed).map(m => (
        <div className="row" key={m.id}>
          <div>{m.username}<small>{m.is_owner ? 'Owner · ' : m.is_coowner ? 'Co-owner · ' : 'Member · '}{m.has_password ? m.email || 'signs in' : m.email ? `${m.email} · no password yet` : 'No sign-in'}</small></div>
          {canManage && !m.is_owner && m.id !== me.id && <span>
            <button type="button" className="btn" onClick={() => { setEditing(m); setError('') }}>Edit</button>{' '}
            <button type="button" className="btn" onClick={() => remove(m)}>Remove</button>
          </span>}
        </div>
      ))}
      {!canManage && <p className="sub">Only an owner or co-owner can add or change members.</p>}
      {canManage && <div key={`${editing?.id}-${version}`} style={{ display: 'contents' }}>
        <h2>{editing ? `Edit ${editing.username}` : 'Add a member'}</h2>
        <label>Name<input name="name" defaultValue={editing?.username} maxLength="80" required autoComplete="off" /></label>
        <label>Role<select name="role" defaultValue={editing?.is_coowner ? 'coowner' : 'member'}>
          <option value="member">Member: adds and views records</option>
          <option value="coowner">Co-owner: can also manage users</option>
        </select></label>
        {!editing?.has_password && <>
          <label>Email (they get an invitation; needed for a co-owner)<input name="email" type="email" defaultValue={editing?.email} autoComplete="off" /></label>
          <label>Password (optional, or they use “Forgot password”)<input name="password" type="password" minLength="8" maxLength="128" autoComplete="new-password" /></label>
        </>}
        <button className="btn primary">{editing ? 'Save member' : 'Add member'}</button>
        {editing && <button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>}
      </div>}
      {notice && <p className="sub" role="status">{notice}</p>}
      {error && <p className="error">{error}</p>}
    </Panel>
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
  const [panel, setPanel] = useState(null)
  const [resetToken, setResetToken] = useState(readResetToken)
  const [theme, setTheme] = useState('light')
  const timer = useRef()

  const load = useCallback(async () => {
    const [users, expense, income, investment, budgets, loans, me] = await Promise.all(
      ['/users', '/expenses', '/incomes', '/investments', '/budgets', '/loans', '/auth/me'].map(p => api('GET', p)))
    setData({
      me,
      members: users.map(u => ({ ...u, name: u.username })),
      records: { expense, income, investment },
      loans,
      budgets: Object.fromEntries(budgets.map(b => [b.category, +b.monthly_limit])),
    })
    setError('')
  }, [])

  /** Forget everything on screen, so the next person to sign in on this browser starts clean. */
  const signOut = useCallback(() => {
    setToken(null); setSignedIn(false); setData(null); setError(''); setPanel(null); setDrawer(null); setToast(null)
    setPerson(0); setPage({ name: 'overview', filter: '', key: 0 })
  }, [])

  useEffect(() => { whenExpired(signOut) }, [signOut])
  useEffect(() => { if (signedIn) load().catch(e => setError(e.message)) }, [signedIn, load])

  useEffect(() => {
    const onHash = () => setResetToken(readResetToken())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const endReset = () => {
    if (!resetToken) return
    window.history.replaceState(null, '', window.location.pathname)
    setResetToken(null)
  }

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

  if (!signedIn || resetToken) return <Login resetToken={resetToken} onDone={() => setSignedIn(true)}
    onResetDone={() => { endReset(); if (!hasToken()) signOut() }} />
  if (!data) return (
    <div className="login"><div className="card">
      {error ? <><p className="error">{error} Check that the API was started with <code>main:app</code>.</p>
        <button className="btn" onClick={() => location.reload()}>Reload</button></> : 'Loading your records…'}
    </div></div>
  )

  const { me, members, records, budgets, loans } = data
  if (!me.email) return <AddEmail me={me} onDone={load} onSignOut={signOut} />
  const users = members.filter(u => !u.removed)
  const myId = me.id
  const nameOf = id => members.find(u => u.id === id)?.name || 'Unknown'
  const selected = users.some(u => u.id === person) ? person : 0
  // Records of a removed member can still be opened and saved without moving them to someone else
  const withRemoved = ids => members.filter(u => !u.removed || ids.includes(u.id))
  const go = (name, filter = '') => { setPage(p => ({ name, filter, key: p.key + 1 })); window.scrollTo(0, 0) }
  const kind = KINDS[page.name] ? page.name : 'expense'
  const shared = { data: records, budgets, range, person: selected, users, nameOf, loans }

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

  // Shown in the sidebar on wide screens and in the menu panel on phones
  const accountLinks = <>
    <ThemeToggle dark={theme === 'dark'} onToggle={flipTheme} />
    <span style={FOOT_ROW}><Icon name="user" />Signed in as {me.name}</span>
    <button type="button" onClick={() => setPanel('account')} style={FOOT_ROW}><Icon name="profile" />My account</button>
    <button type="button" onClick={() => setPanel('members')} style={FOOT_ROW}><Icon name="group" />Members</button>
    <button type="button" onClick={signOut} style={FOOT_ROW}><Icon name="logout" />Log out</button>
  </>

  return (
    <div className="shell">
      <style>{STYLES}</style>
      <aside>
        <div className="logo">Family Finance</div>
        <nav>{PAGES.map(([key, label, icon]) => (
          <button key={key} data-page={key} className={key === page.name ? 'on' : ''} onClick={() => go(key)}><span aria-hidden="true">{icon}</span>{label}</button>
        ))}</nav>
        <div className="foot">{accountLinks}</div>
      </aside>
      <main>
        <div className="top">
          <h1>{PAGES.find(p => p[0] === page.name)[1]}</h1>
          <button type="button" className="btn menu-btn" aria-label="Account and settings" onClick={() => setPanel('menu')}><Icon name="profile" /></button>
          <div className="seg" role="group" aria-label="Person">
            {[{ id: 0, name: 'Everyone' }, ...users].map(u => <button key={u.id} data-person={u.id} className={u.id === selected ? 'on' : ''} onClick={() => setPerson(u.id)}>{u.name}</button>)}
          </div>
          {page.name !== 'loans' && <>
            <DatePicker range={range} onChange={setRange} />
            <button className="btn primary" id="add" onClick={() => setDrawer({ kind })}>＋ Add {kind}</button>
          </>}
        </div>
        {page.name === 'overview' && <Overview {...shared} me={me} onMembers={() => setPanel('members')} go={go} />}
        {KINDS[page.name] && <Records key={`${page.key}-${range}-${selected}`} kind={page.name} {...shared} initialFilter={page.filter}
          onEdit={row => setDrawer({ kind: page.name, row })} onDelete={remove} onChange={change} />}
        {page.name === 'analytics' && <Analytics {...shared} openDay={d => { setRange([d, d]); go('expense') }} />}
        {page.name === 'loans' && <Loans users={withRemoved(loans.map(l => l.user_id))} me={myId} person={selected} nameOf={nameOf} notify={notify} onDataChange={load} />}
        {page.name === 'limits' && <Limits {...shared} onSave={items => run(() => api('PUT', '/budgets', items), 'Limits saved')} />}
      </main>
      {drawer && <Drawer {...drawer} users={withRemoved([drawer.row?.uid])} me={myId} onClose={() => setDrawer(null)} onSave={(p, n) => save(drawer.kind, drawer.row, p, n)} />}
      {panel === 'menu' && <Panel title="Settings" onClose={() => setPanel(null)} onSubmit={e => e.preventDefault()}>
        <div className="menu">{accountLinks}</div>
      </Panel>}
      {panel === 'account' && <Account me={me} onClose={() => setPanel(null)}
        onSaved={() => { setPanel(null); run(async () => {}, 'Account updated') }} />}
      {panel === 'members' && <Members members={members} me={me} canManage={me.can_manage} onClose={() => setPanel(null)} onChanged={load} />}
      {toast && <div className="toast" role="status">{toast.message}{toast.undo && <button onClick={() => { setToast(null); toast.undo() }}>Undo</button>}</div>}
    </div>
  )
}
