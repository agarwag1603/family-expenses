let token = null
try { token = sessionStorage.getItem('token') } catch { /* private mode */ }

export const hasToken = () => Boolean(token)
export function setToken(value) {
  token = value
  try { value ? sessionStorage.setItem('token', value) : sessionStorage.removeItem('token') } catch { /* private mode */ }
}

let onExpired = () => {}
export const whenExpired = fn => { onExpired = fn }

export async function api(method, path, body) {
  const res = await fetch('/api' + path, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  })
  if (res.status === 401) { setToken(null); onExpired(); throw new Error('Your login expired. Sign in again.') }
  if (!res.ok) throw new Error(`The API returned an error (${res.status}).`)
  return res.json()
}

export async function login(form) {
  const res = await fetch('/api/auth/login', { method: 'POST', body: new URLSearchParams(form) })
  if (!res.ok) throw new Error('Sign-in failed. Check your username and password, and that the API is running.')
  const data = await res.json()
  setToken(data.access_token)
  try { sessionStorage.setItem('me', data.username) } catch { /* private mode */ }
}
