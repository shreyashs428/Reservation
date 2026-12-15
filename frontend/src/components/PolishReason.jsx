/*
  Owner helper: rewrites a short rejection reason into a polite message.

  Props
    reason     current reason text
    onChange   (newText) => void, called with the polished text
    source     { kind: 'review', token } | { kind: 'admin', adminKey, reference }
    disabled   boolean
  Renders nothing unless /api/config reports assistant_enabled: true.
*/
import { CircleAlert, Sparkles, Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { useConfig } from '../lib/useConfig'
import { assistantError } from './assistant/errors'
import { Button } from './ui'

function polishError(err) {
  if (err?.code === 'AI_DECLINED') return 'The assistant couldn’t rewrite this note. Please put it in your own words.'
  if (err?.status === 409) return err.message || 'This request has already been decided.'
  if (err?.status === 401) return 'Your owner session has expired. Sign in again to use this.'
  if (err?.status === 404) return 'This request could not be found.'
  if (err?.status === 422) return 'Write a short note first, then try again.'
  const { message } = assistantError(err)
  return message
}

export default function PolishReason(props) {
  const { config } = useConfig()
  if (!config?.assistant_enabled) return null
  return <Polish {...props} />
}

function Polish({ reason = '', onChange, source, disabled = false }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [undo, setUndo] = useState(null) // { previous, polished }
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Once the note is cleared, there is nothing left to undo.
  useEffect(() => {
    if (!reason.trim()) setUndo(null)
    setError(null)
  }, [reason])

  const tooShort = reason.trim().length < 2

  const polish = async () => {
    if (tooShort || loading || disabled) return
    const previous = reason
    setLoading(true)
    setError(null)
    try {
      const res =
        source?.kind === 'admin'
          ? await api.admin.polishReason(source.adminKey, source.reference, previous.trim())
          : await api.polishReason(source?.token, previous.trim())
      if (!alive.current) return
      const text = (res?.text || '').trim()
      if (!text) throw new Error('The assistant returned an empty note. Please try again.')
      onChange?.(text)
      setUndo({ previous, polished: text })
    } catch (err) {
      if (alive.current) setError(polishError(err))
    } finally {
      if (alive.current) setLoading(false)
    }
  }

  const restore = () => {
    if (!undo) return
    onChange?.(undo.previous)
    setUndo(null)
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Button
          variant="secondary"
          size="sm"
          onClick={polish}
          loading={loading}
          disabled={disabled || tooShort}
          title={tooShort ? 'Write a few words first' : undefined}
        >
          {!loading && <Sparkles aria-hidden className="text-marigold-600" />}
          {loading ? 'Polishing…' : 'Polish with AI'}
        </Button>
        <span role="status" aria-live="polite" className="inline-flex">
          {undo && !loading && (
            <span className="inline-flex items-center gap-2 text-[13px] text-ink-subtle">
              Rewritten by AI — edit as you like
              <button
                type="button"
                onClick={restore}
                disabled={disabled}
                className="inline-flex items-center gap-1 rounded-md px-1 font-medium text-forest-700 underline decoration-forest-300 underline-offset-[3px] hover:text-forest-800 disabled:text-sand-500"
              >
                <Undo2 aria-hidden className="h-3.5 w-3.5" />
                Undo
              </button>
            </span>
          )}
        </span>
      </div>
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-[13px] leading-5 text-clay-700">
          <CircleAlert aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  )
}
