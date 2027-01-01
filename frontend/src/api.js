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
  if (!res.ok) {
    const { detail } = await res.json().catch(() => ({}))
    throw new Error(typeof detail === 'string' ? detail : `The API returned an error (${res.status}).`)
  }
  return res.json()
}

export async function login(form) {
  const res = await fetch('/api/auth/login', { method: 'POST', body: new URLSearchParams(form) })
  if (!res.ok) throw new Error('Sign-in failed. Check your username and password, and that the API is running.')
  startSession(await res.json())
}

function startSession(data) {
  setToken(data.access_token)
}

export const register = async body => startSession(await api('POST', '/auth/register', body))
export const updateAccount = async body => startSession(await api('PUT', '/auth/me', body))
export const addMember = body => api('POST', '/users', body)
export const updateMember = (id, body) => api('PUT', `/users/${id}`, body)
export const removeMember = id => api('DELETE', `/users/${id}`)
export const forgotPassword = email => api('POST', '/auth/forgot', { email })
export const resetPassword = (resetToken, password) => api('POST', '/auth/reset', { token: resetToken, password })
