/*
  Conversation state for the guest concierge.

  - History lives in sessionStorage so it survives page changes and reloads in
    the same tab, capped at MAX_MESSAGES (the server accepts at most 16).
  - A message that failed to send stays in the list, marked failed, so the guest
    can retry it. Sending something new replaces it.
*/
import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api'
import { useLang } from '../../lib/i18n'
import { assistantError } from './errors'

export const MAX_MESSAGES = 16
export const MAX_CHARS = 1500
const STORAGE_KEY = 'v74.concierge.v1'

/** The last `max` messages, trimmed so the first one is from the guest (the server requires it). */
function cap(list, max = MAX_MESSAGES) {
  let out = list.slice(-max)
  while (out.length && out[0].role !== 'user') out = out.slice(1)
  return out
}

function load() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]')
    if (!Array.isArray(raw)) return []
    const clean = raw.filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string' && m.content)
    // A failed send from an earlier page view can't be retried meaningfully: drop it.
    while (clean.length && clean[clean.length - 1].role === 'user') clean.pop()
    return cap(
      clean.map(({ role, content, suggestion, steps, comments }) => ({
        role,
        content,
        suggestion: suggestion || null,
        steps: Array.isArray(steps) ? steps.filter((s) => typeof s === 'string').slice(0, 8) : [],
        comments: typeof comments === 'string' ? comments : null,
      })),
    )
  } catch {
    return []
  }
}

function save(list) {
  try {
    const keep = list.filter((m) => !m.failed).map(({ role, content, suggestion, steps, comments }) => ({ role, content, suggestion, steps, comments }))
    if (keep.length) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(cap(keep)))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    /* storage full or blocked: the chat still works for this page view */
  }
}

let nextId = 1
const withId = (m) => ({ ...m, id: nextId++ })

export function useChat() {
  const { lang } = useLang()
  const langRef = useRef(lang)
  langRef.current = lang // the reply follows the language the guest is using the site in
  const [messages, setMessages] = useState(() => load().map(withId))
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null) // { message, retry }
  const latest = useRef(messages)
  const alive = useRef(true)
  const requestId = useRef(0)

  useEffect(() => {
    latest.current = messages
    save(messages)
  }, [messages])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const run = useCallback(async (list) => {
    const id = ++requestId.current
    setSending(true)
    setError(null)
    try {
      const payload = cap(list).map(({ role, content }) => ({ role, content }))
      const res = await api.assistant.chat(payload, langRef.current)
      if (!alive.current || id !== requestId.current) return
      setMessages((prev) =>
        cap([
          ...prev.map((m) => (m.failed ? { ...m, failed: false } : m)),
          withId({
            role: 'assistant',
            content: res.reply,
            suggestion: res.suggestion || null,
            steps: res.steps || [],
            comments: res.comments || null,
          }),
        ]),
      )
    } catch (err) {
      if (!alive.current || id !== requestId.current) return
      setMessages((prev) => prev.map((m, i) => (i === prev.length - 1 && m.role === 'user' ? { ...m, failed: true } : m)))
      setError(assistantError(err))
    } finally {
      if (alive.current && id === requestId.current) setSending(false)
    }
  }, [])

  const send = useCallback(
    (text) => {
      const content = text.trim().slice(0, MAX_CHARS)
      if (!content || sending) return false
      const base = latest.current.filter((m) => !m.failed)
      const list = cap([...base, withId({ role: 'user', content })])
      setMessages(list)
      run(list)
      return true
    },
    [run, sending],
  )

  const retry = useCallback(() => {
    const list = latest.current
    if (sending || !list.length || list[list.length - 1].role !== 'user') return
    setMessages(list.map((m) => ({ ...m, failed: false })))
    run(list)
  }, [run, sending])

  const reset = useCallback(() => {
    requestId.current++ // ignore any answer still on its way
    setSending(false)
    setError(null)
    setMessages([])
  }, [])

  return { messages, sending, error, send, retry, reset }
}
