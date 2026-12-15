export class ApiError extends Error {
  constructor(status, data) {
    super(data?.detail || 'Something went wrong. Please try again.')
    this.status = status
    this.code = data?.code
    this.data = data || {}
  }
}

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, { detail: 'Could not reach the server. Check your connection and try again.' })
  }
  if (res.status === 204) return null
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}

const adminHeaders = (key) => ({ 'X-Admin-Key': key })

export const api = {
  config: () => request('/config'),
  availability: (start, end) => {
    const q = new URLSearchParams()
    if (start) q.set('start', start)
    if (end) q.set('end', end)
    return request(`/availability?${q}`)
  },
  createBooking: (body) => request('/bookings', { method: 'POST', body }),
  attractions: () => request('/attractions'),
  photos: () => request('/photos'),
  myBooking: {
    lookup: (reference, email) => request('/my-booking', { method: 'POST', body: { reference, email } }),
    cancel: (reference, email, reason) =>
      request('/my-booking/cancel', { method: 'POST', body: { reference, email, reason: reason || null } }),
  },
  assistant: {
    /** messages: [{ role: 'user' | 'assistant', content: string }], last one from the user. */
    chat: (messages, lang) => request('/assistant/chat', { method: 'POST', body: { messages, lang } }),
  },
  review: (token) => request(`/review/${encodeURIComponent(token)}`),
  approve: (token) => request(`/review/${encodeURIComponent(token)}/approve`, { method: 'POST' }),
  reject: (token, reason) => request(`/review/${encodeURIComponent(token)}/reject`, { method: 'POST', body: { reason } }),
  polishNote: (note) => request('/assistant/polish-note', { method: 'POST', body: { note } }),
  polishReason: (token, reason) =>
    request(`/review/${encodeURIComponent(token)}/polish-reason`, { method: 'POST', body: { reason } }),
  admin: {
    login: (key) => request('/admin/login', { method: 'POST', headers: adminHeaders(key) }),
    blocks: (key) => request('/admin/blocks', { headers: adminHeaders(key) }),
    createBlock: (key, body) => request('/admin/blocks', { method: 'POST', body, headers: adminHeaders(key) }),
    deleteBlock: (key, id) => request(`/admin/blocks/${id}`, { method: 'DELETE', headers: adminHeaders(key) }),
    bookings: (key) => request('/admin/bookings', { headers: adminHeaders(key) }),
    approve: (key, ref) => request(`/admin/bookings/${encodeURIComponent(ref)}/approve`, { method: 'POST', headers: adminHeaders(key) }),
    reject: (key, ref, reason) =>
      request(`/admin/bookings/${encodeURIComponent(ref)}/reject`, { method: 'POST', body: { reason }, headers: adminHeaders(key) }),
    polishReason: (key, ref, reason) =>
      request(`/admin/bookings/${encodeURIComponent(ref)}/polish-reason`, { method: 'POST', body: { reason }, headers: adminHeaders(key) }),
  },
}
