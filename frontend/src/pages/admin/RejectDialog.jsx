import { useEffect, useId, useRef, useState } from 'react'
import PolishReason from '../../components/PolishReason'
import { Alert, Button, Chip, Field, Modal, cx } from '../../components/ui'
import { api } from '../../lib/api'
import { plural } from '../../lib/dates'
import { QUICK_REASONS } from '../../lib/reasons'
import { DateRange } from './parts'
import { REASON_MAX, REASON_MIN, firstName } from './utils'

function reasonError(text) {
  const t = text.trim()
  if (t.length < REASON_MIN) return `Please write a short reason (at least ${REASON_MIN} characters).`
  if (t.length > REASON_MAX) return `Please keep the reason under ${REASON_MAX} characters.`
  return null
}

/**
 * Reject a pending request with a reason the guest will receive by email.
 * Keep the component mounted with the same `key` per booking so a half-written reason survives Cancel.
 */
export default function RejectDialog({ open, booking, adminKey, onClose, onRejected, onAlreadyDecided, onUnauthorized }) {
  const [reason, setReason] = useState('')
  const [attempted, setAttempted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const textRef = useRef(null)
  const formId = useId()
  const fieldId = useId()
  const chipsLabelId = useId()
  const [finePointer] = useState(() => window.matchMedia('(pointer: fine)').matches)

  useEffect(() => {
    if (open) {
      setError(null)
      setAttempted(false)
    }
  }, [open])

  if (!booking) return null
  const name = firstName(booking.guest_name)
  const invalid = reasonError(reason)
  const showError = attempted && invalid

  const submit = async (e) => {
    e?.preventDefault()
    if (submitting) return
    setAttempted(true)
    if (invalid) {
      textRef.current?.focus()
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const sent = reason.trim()
      const res = await api.admin.reject(adminKey, booking.reference, sent)
      setSubmitting(false)
      setReason('')
      onRejected(booking, res?.status || 'REJECTED', sent)
    } catch (err) {
      setSubmitting(false)
      if (err.status === 401) onUnauthorized()
      else if (err.status === 409 && err.data?.status) onAlreadyDecided(booking, err)
      else setError(err.message)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!submitting}
      title="Reject request"
      description={`${booking.guest_name} will be emailed your reason, and the dates open up for others.`}
      initialFocusRef={finePointer ? textRef : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="danger" type="submit" form={formId} loading={submitting}>
            Reject request
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="space-y-5">
        <section aria-label="Request" className="rounded-lg bg-sand-50 p-3.5 ring-1 ring-inset ring-line">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium text-ink">{booking.guest_name}</p>
              <p className="mt-0.5 text-[13px] text-ink-muted">
                <DateRange from={booking.check_in} to={booking.check_out} />
                <span aria-hidden> · </span>
                <span className="sr-only">, </span>
                {plural(booking.nights, 'night', 'nights')}
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs leading-6 text-ink-subtle">{booking.reference}</span>
          </div>
          {booking.comments && (
            <p className="mt-3 border-t border-line pt-3 text-[13px] leading-5 text-ink-muted">“{booking.comments}”</p>
          )}
        </section>

        <div>
          <p id={chipsLabelId} className="text-sm font-medium text-ink">
            Quick reasons
          </p>
          <div role="group" aria-labelledby={chipsLabelId} className="mt-2 flex flex-wrap gap-2">
            {QUICK_REASONS.map((r) => (
              <Chip
                key={r}
                selected={reason === r}
                disabled={submitting}
                onClick={() => {
                  setReason(r)
                  setError(null)
                }}
                className="h-auto! min-h-10 max-w-full whitespace-normal py-2 text-left leading-5 lg:min-h-8 lg:py-1.5"
              >
                {r}
              </Chip>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <label htmlFor={fieldId} className="text-sm font-medium text-ink">
              Reason for {name}
            </label>
            <span
              aria-hidden
              className={cx('text-xs tabular-nums', reason.trim().length > REASON_MAX ? 'text-clay-700' : 'text-ink-subtle')}
            >
              {reason.length}/{REASON_MAX}
            </span>
          </div>
          <Field
            ref={textRef}
            id={fieldId}
            textarea
            rows={4}
            maxLength={REASON_MAX}
            value={reason}
            disabled={submitting}
            onChange={(e) => setReason(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e)
            }}
            placeholder="Pick a quick reason above, or write your own."
            error={showError ? invalid : undefined}
            hint={`${name} sees this in the email, exactly as written.`}
          />
          <div className="mt-3 empty:hidden">
            <PolishReason
              reason={reason}
              onChange={setReason}
              source={{ kind: 'admin', adminKey, reference: booking.reference }}
              disabled={submitting}
            />
          </div>
        </div>

        {error && (
          <Alert tone="error" title="Could not reject this request">
            {error}
          </Alert>
        )}
      </form>
    </Modal>
  )
}
