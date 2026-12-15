/*
  Friendly wording for assistant errors (chat and "Polish with AI").
  Returns { message, retry, key } where retry says whether trying again can help
  and key names the case, so the guest chat can show it in the guest's language.
  `message` stays English (the owner's pages are English).
*/
export function assistantError(err) {
  const status = err?.status
  const code = err?.code
  if (status === 0) {
    return { message: 'You seem to be offline. Check your connection and try again.', retry: true, key: 'offline' }
  }
  if (status === 503 && code === 'AI_BUSY') {
    return { message: 'The assistant is busy right now. Please try again in a minute.', retry: true, key: 'busy' }
  }
  if (status === 503 && code === 'AI_DISABLED') {
    return { message: 'The assistant is switched off at the moment.', retry: false, key: 'disabled' }
  }
  if (status === 503) {
    return { message: 'The assistant isn’t available yet.', retry: false, key: 'not_ready' }
  }
  if (status === 502) {
    return { message: err.message || 'The assistant is unavailable right now. Please try again shortly.', retry: true, key: 'unavailable' }
  }
  if (status === 429) {
    return { message: 'That’s a lot of questions in a short time. Please wait a few minutes, then try again.', retry: true, key: 'rate_limit' }
  }
  return { message: err?.message || 'Something went wrong. Please try again.', retry: true, key: err?.message ? null : 'generic' }
}
