import { differenceInCalendarDays, format, isToday, isValid, isYesterday, parseISO, startOfToday } from 'date-fns'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Check, Clock, Link2Off, Mail, Phone, RotateCw, Send, User, X } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import PolishReason from '../components/PolishReason'
import Ticket from '../components/Ticket'
import { Alert, Button, ButtonLink, Card, Chip, Field, Page, Skeleton, StatusPill, cx } from '../components/ui'
import { api } from '../lib/api'
import { fromIso, nice, plural } from '../lib/dates'
import { QUICK_REASONS } from '../lib/reasons'
import { useConfig } from '../lib/useConfig'

/*
  Owner review page, opened from the Approve / Reject buttons in the request email.
  The link may carry ?action=approve or ?action=reject, which only preselects the choice:
  nothing is ever decided on page load, because email scanners open every link they see.
*/

const REASON_MIN = 5
const REASON_MAX = 500

const panelMotion = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, transition: { duration: 0.12 } },
}

const intentFrom = (value) => {
  const v = (value || '').trim().toLowerCase()
  return v === 'approve' || v === 'reject' ? v : null
}

const firstNameOf = (name) => (name || '').trim().split(/\s+/)[0] || 'The guest'

/** Server timestamps are UTC. SQLite drops the offset, so add it back before parsing. */
function parseServerDate(value) {
  if (!value) return null
  const s = String(value).trim().replace(' ', 'T')
  const d = parseISO(/(?:z|[+-]\d{2}(?::?\d{2})?)$/i.test(s) ? s : `${s}Z`)
  return isValid(d) ? d : null
}

function whenLabel(d) {
  const time = format(d, 'h:mm aaa')
  if (isToday(d)) return `today at ${time}`
  if (isYesterday(d)) return `yesterday at ${time}`
  return `${format(d, 'd MMM yyyy')} at ${time}`
}

/** Indian mobile numbers as "+91 98200 12345", with a tel: link that works from anywhere. */
function phoneLink(raw) {
  const value = String(raw || '').trim()
  const digits = value.replace(/\D/g, '')
  const local = digits.length === 10 ? digits : digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : null
  if (!local) return { href: `tel:${value.replace(/[^\d+]/g, '')}`, label: value }
  return { href: `tel:+91${local}`, label: `+91 ${local.slice(0, 5)} ${local.slice(5)}` }
}

function reasonProblem(text) {
  if (!text) return 'Please add a short reason. It is sent to the guest.'
  if (text.length < REASON_MIN) return `Please write at least ${REASON_MIN} characters.`
  if (text.length > REASON_MAX) return `Please keep it to ${REASON_MAX} characters or fewer.`
  return null
}

const STATUS_WORD = { APPROVED: 'confirmed', PENDING: 'awaiting approval', REJECTED: 'declined', CANCELLED: 'cancelled' }

function useDocumentTitle(title) {
  useEffect(() => {
    const previous = document.title
    document.title = title
    return () => {
      document.title = previous
    }
  }, [title])
}

export default function Review() {
  const { token } = useParams()
  const [params] = useSearchParams()
  const { config } = useConfig()

  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [openedPending, setOpenedPending] = useState(true)
  const [intent, setIntent] = useState(() => intentFrom(params.get('action')))
  const [reason, setReason] = useState('')
  const [reasonTouched, setReasonTouched] = useState(false)
  const [triedReject, setTriedReject] = useState(false)
  const [serverReasonError, setServerReasonError] = useState(null)
  const [busy, setBusy] = useState(null) // 'approve' | 'reject' | null
  const [actionError, setActionError] = useState(null) // { kind, message }
  const [outcome, setOutcome] = useState(null) // 'decided' (just now, here) | 'conflict' (decided elsewhere) | null
  const [focusOnMount, setFocusOnMount] = useState(null) // 'reason' | 'reject' | 'outcome'
  const [refocus, setRefocus] = useState(null) // 'approve' | 'send' | 'reason'
  const [announcement, setAnnouncement] = useState('')

  const approveRef = useRef(null)
  const sendRef = useRef(null)
  const reasonRef = useRef(null)
  const latest = useRef(0)

  /** Fetch the request. `quiet` keeps the current screen (used by "Try again") instead of the skeleton. */
  const load = useCallback(
    async ({ quiet = false } = {}) => {
      const id = ++latest.current
      if (!quiet) {
        setLoadError(null)
        setData(null)
      }
      try {
        const d = await api.review(token)
        if (id !== latest.current) return
        setLoadError(null)
        setData(d)
        setOpenedPending(d.status === 'PENDING')
      } catch (e) {
        if (id === latest.current) setLoadError(e)
      }
    },
    [token],
  )

  useEffect(() => {
    load()
  }, [load])

  // Put focus back on the control that was busy once it is enabled again.
  useEffect(() => {
    if (!refocus || busy) return
    const el = { approve: approveRef, send: sendRef, reason: reasonRef }[refocus]?.current
    el?.focus()
    setRefocus(null)
  }, [refocus, busy])

  const firstName = firstNameOf(data?.guest_name)
  const submitting = busy !== null
  useDocumentTitle(`${data ? `Review ${data.reference}` : 'Booking request'} · ${config?.property_name || '74, Vrindavan'}`)

  const today = useMemo(() => (config?.today ? fromIso(config.today) : startOfToday()), [config?.today])

  const trimmed = reason.trim()
  const reasonError =
    serverReasonError || (triedReject || (reasonTouched && trimmed.length > 0) ? reasonProblem(trimmed) : null)

  const changeReason = (value) => {
    setReason(value)
    setServerReasonError(null)
  }

  const act = async (kind) => {
    if (busy || !data) return
    setActionError(null)
    let clean = ''
    if (kind === 'reject') {
      clean = reason.trim()
      setTriedReject(true)
      setServerReasonError(null)
      if (reasonProblem(clean)) {
        reasonRef.current?.focus()
        return
      }
    }
    setBusy(kind)
    setAnnouncement(kind === 'approve' ? 'Approving the booking…' : 'Sending the rejection…')
    try {
      const res = kind === 'approve' ? await api.approve(token) : await api.reject(token, clean)
      setData((d) => ({
        ...d,
        status: res?.status || (kind === 'approve' ? 'APPROVED' : 'REJECTED'),
        rejection_reason: kind === 'reject' ? clean : d.rejection_reason,
        decided_at: new Date().toISOString(),
      }))
      setOutcome('decided')
      // Focus moves to the result heading, which screen readers read out.
      setFocusOnMount('outcome')
      setAnnouncement('')
    } catch (e) {
      const decidedStatus = e?.data?.status
      if (e.status === 409 && decidedStatus && decidedStatus !== 'PENDING') {
        // Someone (usually the owner area) decided first: show the final state and fetch its details.
        setData((d) => ({ ...d, status: decidedStatus }))
        setOutcome('conflict')
        setFocusOnMount('outcome')
        setAnnouncement(e.message)
        api.review(token).then(
          (fresh) => setData((d) => ({ ...d, ...fresh })),
          () => {},
        )
      } else if (e.status === 422 && kind === 'reject') {
        setServerReasonError(e.data?.fields?.reason || e.message)
        setAnnouncement('')
        setRefocus('reason')
      } else {
        setActionError({ kind, message: e.message })
        setAnnouncement('')
        setRefocus(kind === 'approve' ? 'approve' : 'send')
      }
    } finally {
      setBusy(null)
    }
  }

  const openReject = () => {
    setActionError(null)
    setFocusOnMount('reason')
    setIntent('reject')
  }

  const closeReject = () => {
    setActionError(null)
    setTriedReject(false)
    setServerReasonError(null)
    setFocusOnMount('reject')
    setIntent(null)
  }

  if (loadError) {
    return loadError.status === 404 ? <InvalidLink /> : <LoadFailed error={loadError} onRetry={() => load({ quiet: true })} />
  }
  if (!data) return <ReviewSkeleton />

  const pending = data.status === 'PENDING'
  const created = parseServerDate(data.created_at)
  const name = data.guest_name || 'Guest'

  return (
    <Page className="container-page py-8 sm:py-12">
      <div className="mx-auto max-w-[680px]">
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>

        <header>
          <p className="eyebrow flex flex-wrap items-center gap-x-2">
            Booking request
            <span aria-hidden className="text-forest-300">
              ·
            </span>
            <span className="font-mono font-medium tracking-[0.04em]">
              <span className="sr-only">reference </span>
              {data.reference}
            </span>
          </p>
          <h1 className="display mt-2 text-balance text-[34px] leading-[1.1] [overflow-wrap:anywhere] sm:text-[44px]">
            {openedPending ? `${name} would like to stay` : `${name}’s booking request`}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-ink-subtle">
            <StatusPill status={data.status} />
            {created && (
              <span>
                Requested <time dateTime={created.toISOString()}>{whenLabel(created)}</time>
              </span>
            )}
          </div>
        </header>

        {pending && <Flags data={data} firstName={firstName} today={today} maxNights={config?.max_nights ?? 2} />}

        <Details data={data} today={today} />

        <div className="mt-4">
          <AnimatePresence mode="wait" initial={false}>
            {!pending ? (
              <Outcome key="outcome" data={data} outcome={outcome} firstName={firstName} autoFocus={focusOnMount === 'outcome'} />
            ) : intent === 'reject' ? (
              <RejectPanel
                key="reject"
                token={token}
                firstName={firstName}
                reason={reason}
                onReasonChange={changeReason}
                onReasonBlur={() => setReasonTouched(true)}
                reasonError={reasonError}
                actionError={actionError}
                busy={busy}
                submitting={submitting}
                onSubmit={() => act('reject')}
                onBack={closeReject}
                reasonRef={reasonRef}
                sendRef={sendRef}
                autoFocus={focusOnMount === 'reason'}
              />
            ) : (
              <DecidePanel
                key="decide"
                confirming={intent === 'approve'}
                firstName={firstName}
                busy={busy}
                actionError={actionError}
                onApprove={() => act('approve')}
                onReject={openReject}
                approveRef={approveRef}
                focusReject={focusOnMount === 'reject'}
              />
            )}
          </AnimatePresence>
        </div>
      </div>
    </Page>
  )
}

/* ---------- Flags: arriving today, back-to-back, past dates ---------- */

function Flags({ data, firstName, today, maxNights }) {
  const adjacent = data.adjacent ?? []
  const checkIn = fromIso(data.check_in)
  const passed = !data.arriving_today && differenceInCalendarDays(checkIn, today) < 0
  if (!data.arriving_today && !adjacent.length && !passed) return null

  const before = adjacent.filter((a) => a.check_out === data.check_in).length
  const after = adjacent.filter((a) => a.check_in === data.check_out).length
  const where = before && after ? 'on both sides of these dates' : before ? 'right before these dates' : 'right after these dates'
  const total =
    data.nights + adjacent.reduce((n, a) => n + Math.max(0, differenceInCalendarDays(fromIso(a.check_out), fromIso(a.check_in))), 0)

  return (
    <div className="mt-6 space-y-3">
      {data.arriving_today && (
        <Alert tone="info" title="Arriving today">
          {firstName} wants to check in today, so a quick reply helps them plan.
        </Alert>
      )}
      {passed && (
        <Alert tone="warn" title="The check-in date has passed">
          This request was for {nice(checkIn)}, which is already behind us.
        </Alert>
      )}
      {adjacent.length > 0 && (
        <Alert tone="warn" title="Back-to-back stay">
          <p>
            {firstName} also has {adjacent.length === 1 ? 'a stay' : `${adjacent.length} stays`} {where}. Together that’s{' '}
            {plural(total, 'night', 'nights')} in a row{total > maxNights ? `, more than the ${maxNights}-night limit` : ''}.
          </p>
          <ul className="mt-2 space-y-1">
            {adjacent.map((a) => (
              <li key={a.reference}>
                <span className="font-mono text-[13px] font-medium">{a.reference}</span>
                {`: ${nice(a.check_in)} → ${nice(a.check_out)} (${STATUS_WORD[a.status] || String(a.status).toLowerCase()})`}
              </li>
            ))}
          </ul>
        </Alert>
      )}
    </div>
  )
}

/* ---------- Request details ---------- */

function Details({ data, today }) {
  const ids = useId()
  const phone = phoneLink(data.guest_phone)
  const comments = (data.comments || '').trim()
  return (
    <Card className="mt-6">
      <section aria-labelledby={`${ids}-stay`} className="px-5 py-5 sm:px-6 sm:py-6">
        <h2 id={`${ids}-stay`} className="sr-only">
          Stay
        </h2>
        <Ticket checkIn={data.check_in} checkOut={data.check_out} nights={data.nights} today={today} />
      </section>

      <section aria-labelledby={`${ids}-guest`} className="border-t border-line px-5 pb-2 pt-4 sm:px-6 sm:pt-5">
        <h2 id={`${ids}-guest`} className="text-[13px] font-medium text-ink-subtle">
          Guest
        </h2>
        <dl className="mt-1 divide-y divide-line">
          <DetailRow icon={User} label="Name">
            {data.guest_name}
          </DetailRow>
          <DetailRow icon={Mail} label="Email">
            <a className="link inline-block py-2" href={`mailto:${data.guest_email}`}>
              {data.guest_email}
            </a>
          </DetailRow>
          <DetailRow icon={Phone} label="Phone">
            <a className="link inline-block py-2 tabular-nums" href={phone.href}>
              {phone.label}
            </a>
          </DetailRow>
        </dl>
      </section>

      <section aria-labelledby={`${ids}-notes`} className="border-t border-line px-5 py-4 sm:px-6 sm:py-5">
        <h2 id={`${ids}-notes`} className="text-[13px] font-medium text-ink-subtle">
          Comments
        </h2>
        {comments ? (
          <p className="mt-2 whitespace-pre-line text-[15px] leading-6 text-ink [overflow-wrap:anywhere]">{comments}</p>
        ) : (
          <p className="mt-2 text-[15px] leading-6 text-ink-subtle">No comments from the guest.</p>
        )}
      </section>
    </Card>
  )
}

function DetailRow({ icon: Icon, label, children }) {
  return (
    <div className="flex min-h-12 items-center gap-3 py-1">
      <Icon aria-hidden className="h-4 w-4 shrink-0 text-ink-subtle" />
      <dt className="w-14 shrink-0 text-sm text-ink-subtle sm:w-20">{label}</dt>
      <dd className="min-w-0 flex-1 text-[15px] text-ink [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

/* ---------- Decision panels ---------- */

function DecidePanel({ confirming, firstName, busy, actionError, onApprove, onReject, approveRef, focusReject }) {
  const headingId = useId()
  const rejectRef = useRef(null)

  useEffect(() => {
    if (focusReject) rejectRef.current?.focus()
    // Focus only when the panel appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <motion.section {...panelMotion} aria-labelledby={headingId} className="rounded-xl border border-line bg-surface p-5 shadow-xs sm:p-6">
      <h2 id={headingId} className="text-[17px] font-semibold text-ink">
        {confirming ? 'Confirm approval' : 'Your decision'}
      </h2>
      <p className="mt-1 text-sm leading-6 text-ink-muted">
        {confirming
          ? `Nothing has been sent yet. Approve to book these dates and email ${firstName} a confirmation.`
          : `Approving emails ${firstName} a confirmation straight away. Rejecting asks you for a short reason first.`}
      </p>

      <AnimatePresence>
        {actionError && (
          <Alert tone="error" title="The booking wasn’t approved" className="mt-4">
            {actionError.message}
          </Alert>
        )}
      </AnimatePresence>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <Button ref={approveRef} size="lg" className="sm:flex-1" onClick={onApprove} loading={busy === 'approve'} disabled={!!busy}>
          {busy !== 'approve' && <Check aria-hidden />}
          {busy === 'approve' ? 'Approving…' : 'Approve booking'}
        </Button>
        <Button ref={rejectRef} size="lg" variant="secondary" className="sm:flex-1" onClick={onReject} disabled={!!busy}>
          <X aria-hidden /> Reject
        </Button>
      </div>
    </motion.section>
  )
}

function RejectPanel({
  token,
  firstName,
  reason,
  onReasonChange,
  onReasonBlur,
  reasonError,
  actionError,
  busy,
  submitting,
  onSubmit,
  onBack,
  reasonRef,
  sendRef,
  autoFocus,
}) {
  const ids = useId()
  const fieldId = `${ids}-reason`
  const countId = `${ids}-count`
  const trimmed = reason.trim()

  useEffect(() => {
    if (autoFocus) reasonRef.current?.focus()
    // Focus only when the panel appears (after the owner pressed Reject), never on page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <motion.section
      {...panelMotion}
      aria-labelledby={`${ids}-title`}
      className="rounded-xl border border-line bg-surface p-5 shadow-xs sm:p-6"
    >
      <h2 id={`${ids}-title`} className="text-[17px] font-semibold text-ink">
        Reject this request
      </h2>
      <p className="mt-1 text-sm leading-6 text-ink-muted">
        {firstName} gets an email with your reason, and the dates open up for other guests.
      </p>

      {/* Not a <form>: a stray submit button elsewhere in the panel must never send the rejection. */}
      <div>
        <div className="mt-5">
          <p id={`${ids}-quick`} className="text-sm font-medium text-ink">
            Quick reasons
          </p>
          <div role="group" aria-labelledby={`${ids}-quick`} className="mt-2 flex flex-wrap gap-2">
            {QUICK_REASONS.map((r) => {
              const selected = trimmed === r
              return (
                <Chip
                  key={r}
                  selected={selected}
                  disabled={submitting}
                  onClick={() => onReasonChange(selected ? '' : r)}
                  className="!h-auto min-h-10 max-w-full whitespace-normal py-2 text-left leading-5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {r}
                </Chip>
              )
            })}
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <label htmlFor={fieldId} className="text-sm font-medium text-ink">
              Reason for {firstName}
            </label>
            <span
              id={countId}
              className={cx('text-xs tabular-nums', reason.length > REASON_MAX ? 'font-medium text-clay-700' : 'text-ink-subtle')}
            >
              {reason.length}/{REASON_MAX}
              <span className="sr-only"> characters</span>
            </span>
          </div>
          <Field
            id={fieldId}
            ref={reasonRef}
            textarea
            rows={4}
            value={reason}
            maxLength={REASON_MAX}
            disabled={submitting}
            placeholder="Pick a quick reason above, or write your own."
            onChange={(e) => onReasonChange(e.target.value)}
            onBlur={onReasonBlur}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                onSubmit()
              }
            }}
            error={reasonError || undefined}
            hint={reasonError ? undefined : `${firstName} sees this exactly as you write it.`}
            aria-describedby={`${fieldId}-msg ${countId}`}
          />
          <div className="mt-3 empty:hidden">
            <PolishReason reason={reason} onChange={onReasonChange} source={{ kind: 'review', token }} disabled={submitting} />
          </div>
        </div>

        <AnimatePresence>
          {actionError && (
            <Alert tone="error" title="The rejection wasn’t sent" className="mt-5">
              {actionError.message}
            </Alert>
          )}
        </AnimatePresence>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onBack} disabled={submitting}>
            <ArrowLeft aria-hidden /> Back
          </Button>
          <Button ref={sendRef} variant="danger" onClick={onSubmit} loading={busy === 'reject'}>
            {busy !== 'reject' && <Send aria-hidden />}
            {busy === 'reject' ? 'Sending…' : 'Send rejection'}
          </Button>
        </div>
      </div>
    </motion.section>
  )
}

/* ---------- Final state ---------- */

function Outcome({ data, outcome, firstName, autoFocus }) {
  const headingId = useId()
  const headingRef = useRef(null)
  const approved = data.status === 'APPROVED'
  const decided = parseServerDate(data.decided_at)

  useEffect(() => {
    if (autoFocus) headingRef.current?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  let title
  let body
  if (data.status === 'CANCELLED') {
    title = `${firstName} cancelled this ${outcome === 'conflict' ? 'booking before your choice went through' : 'booking'}`
    body = 'Nothing needs doing: the dates are free again for other guests.'
  } else if (outcome === 'decided') {
    title = approved ? `Confirmed. ${firstName} has been emailed.` : `Declined. ${firstName} has been emailed your reason.`
    body = approved ? 'The dates are now booked on the calendar.' : 'The dates are free again for other guests.'
  } else if (outcome === 'conflict') {
    title = approved ? 'This request was already confirmed' : 'This request was already declined'
    body = 'It was decided before your choice went through, perhaps from the owner area, so nothing was changed.'
  } else {
    title = approved ? 'This stay is confirmed' : 'This request was declined'
    body = approved
      ? `${firstName} was emailed a confirmation, and the dates are booked on the calendar.`
      : `${firstName} was emailed the reason below, and the dates were freed for other guests.`
  }

  return (
    <motion.section
      {...panelMotion}
      aria-labelledby={headingId}
      className={cx(
        'rounded-xl border p-5 shadow-xs sm:p-6',
        approved ? 'border-forest-200 bg-forest-50' : 'border-line bg-surface',
      )}
    >
      <div className="flex items-start gap-3.5">
        <span
          aria-hidden
          className={cx(
            'grid h-10 w-10 shrink-0 place-items-center rounded-full',
            approved ? 'bg-forest-700 text-white' : 'bg-sand-100 text-ink-muted ring-1 ring-inset ring-line-strong',
          )}
        >
          {approved ? <Check className="h-5 w-5" strokeWidth={2.25} /> : <X className="h-5 w-5" strokeWidth={2.25} />}
        </span>
        <div className="min-w-0 flex-1 pt-1.5">
          <h2 id={headingId} ref={headingRef} tabIndex={-1} className="text-[17px] font-semibold leading-6 text-ink outline-none">
            {title}
          </h2>
          <p className={cx('mt-1 text-sm leading-6', approved ? 'text-forest-900' : 'text-ink-muted')}>{body}</p>
        </div>
      </div>

      {/* Below the title: full width on phones, aligned with the title from sm up. */}
      <div className="sm:pl-[54px]">
        {!approved && data.rejection_reason && (
          <figure className="mt-4 rounded-lg bg-sand-50 px-4 py-3 ring-1 ring-inset ring-line">
            <figcaption className="text-xs font-medium text-ink-subtle">Reason sent to {firstName}</figcaption>
            <blockquote className="mt-1 whitespace-pre-line text-[15px] leading-6 text-ink [overflow-wrap:anywhere]">
              {data.rejection_reason}
            </blockquote>
          </figure>
        )}

        {outcome !== 'decided' && decided && (
          <p className={cx('mt-3 flex items-center gap-1.5 text-[13px]', approved ? 'text-forest-900' : 'text-ink-subtle')}>
            <Clock aria-hidden className="h-3.5 w-3.5 shrink-0" />
            <span>
              Decided <time dateTime={decided.toISOString()}>{whenLabel(decided)}</time>
            </span>
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <ButtonLink to="/admin" variant="secondary">
            Open owner area
          </ButtonLink>
        </div>
      </div>
    </motion.section>
  )
}

/* ---------- Loading and error states ---------- */

function ReviewSkeleton() {
  return (
    <Page className="container-page py-8 sm:py-12">
      <div className="mx-auto max-w-[680px]" aria-busy="true">
        <h1 className="sr-only">Booking request</h1>
        <p role="status" className="sr-only">
          Loading the booking request…
        </p>
        <Skeleton className="h-3 w-28" />
        <Skeleton className="mt-4 h-9 w-4/5 sm:h-11" />
        <div className="mt-4 flex gap-3">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-5 w-44" />
        </div>
        <Card className="mt-8">
          <div className="flex items-center justify-between gap-6 px-5 py-6 sm:px-6">
            <div className="space-y-2">
              <Skeleton className="h-3 w-14" />
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-3.5 w-16" />
            </div>
            <Skeleton className="h-6 w-20 rounded-full" />
            <div className="flex flex-col items-end space-y-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-3.5 w-16" />
            </div>
          </div>
          <div className="space-y-4 border-t border-line px-5 py-5 sm:px-6">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <div className="space-y-2.5 border-t border-line px-5 py-5 sm:px-6">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </Card>
        <Card className="mt-4 p-5 sm:p-6">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-3 h-3.5 w-3/4" />
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Skeleton className="h-12 w-full rounded-lg sm:flex-1" />
            <Skeleton className="h-12 w-full rounded-lg sm:flex-1" />
          </div>
        </Card>
      </div>
    </Page>
  )
}

function InvalidLink() {
  return (
    <Page className="container-page py-16 sm:py-24">
      <div className="mx-auto flex max-w-md flex-col items-center text-center">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-sand-100 text-ink-subtle ring-1 ring-inset ring-line">
          <Link2Off aria-hidden className="h-5 w-5" />
        </span>
        <h1 className="display mt-6 text-[34px] leading-[1.1] sm:text-[44px]">This review link doesn’t work</h1>
        <p className="mt-3 text-[15px] leading-6 text-ink-muted">
          We couldn’t find a booking request for it. The link may have been copied only in part, or the request is no longer
          in the system.
        </p>
        <p className="mt-3 text-[15px] leading-6 text-ink-muted">
          Open it straight from the email again, or find the request in the owner area.
        </p>
        <div className="mt-8">
          <ButtonLink to="/admin" variant="primary">
            Open owner area
          </ButtonLink>
        </div>
      </div>
    </Page>
  )
}

function LoadFailed({ error, onRetry }) {
  const [retrying, setRetrying] = useState(false)
  const retry = async () => {
    setRetrying(true)
    try {
      await onRetry()
    } finally {
      setRetrying(false)
    }
  }
  return (
    <Page className="container-page py-16 sm:py-24">
      <div className="mx-auto max-w-md">
        <h1 className="display text-center text-[34px] leading-[1.1] sm:text-[44px]">Couldn’t load this request</h1>
        <p className="mt-3 text-center text-[15px] leading-6 text-ink-muted">
          Nothing has been approved or rejected. Check your connection, then try again.
        </p>
        <Alert tone="error" className="mt-8">
          {error?.message || 'Something went wrong. Please try again.'}
        </Alert>
        <div className="mt-6 flex justify-center">
          <Button variant="secondary" loading={retrying} onClick={retry}>
            {!retrying && <RotateCw aria-hidden />}
            {retrying ? 'Trying again…' : 'Try again'}
          </Button>
        </div>
      </div>
    </Page>
  )
}
