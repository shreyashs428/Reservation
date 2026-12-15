import { format } from 'date-fns'
import { CalendarX2, Trash2, TriangleAlert } from 'lucide-react'
import { useRef, useState } from 'react'
import { Alert, Badge, Button, Card, EmptyState, Field, IconButton, Modal, Skeleton, StatusPill } from '../../components/ui'
import { api } from '../../lib/api'
import { fromIso, nice, plural } from '../../lib/dates'
import { DateRange } from './parts'
import { NOTE_MAX, daysBetween, isoAddDays, remainingNights, validateBlockRange } from './utils'

export default function Blocks({ blocks, loading, todayIso, adminKey, onCreated, onRemoved, onUnauthorized, onFindBooking }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [note, setNote] = useState('')
  const [attempted, setAttempted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)
  const [conflict, setConflict] = useState(null)

  const [target, setTarget] = useState(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [removeError, setRemoveError] = useState(null)
  const cancelRef = useRef(null)
  const listHeadingRef = useRef(null)

  const errors = validateBlockRange(from, to, todayIso)
  const valid = !errors.from && !errors.to
  const nights = valid ? daysBetween(from, to) : 0

  const resetFeedback = () => {
    setConflict(null)
    setFormError(null)
  }

  const changeFrom = (value) => {
    setFrom(value)
    resetFeedback()
    // Start with a one-night block; the owner then moves the end date.
    if (value && (!to || to <= value)) setTo(isoAddDays(value, 1))
  }

  const submit = async (e) => {
    e.preventDefault()
    if (saving) return
    setAttempted(true)
    resetFeedback()
    if (!valid) return
    setSaving(true)
    try {
      const block = await api.admin.createBlock(adminKey, { start_date: from, end_date: to, note: note.trim() || null })
      setFrom('')
      setTo('')
      setNote('')
      setAttempted(false)
      onCreated(block)
    } catch (err) {
      if (err.status === 401) return onUnauthorized()
      if (err.status === 409) {
        setConflict({
          detail: err.message,
          conflicts: err.data?.conflicts || [],
          overlapsBlock: !!err.data?.overlaps_block,
        })
      } else {
        setFormError(err.message)
      }
    } finally {
      setSaving(false)
    }
  }

  const askRemove = (block) => {
    setTarget(block)
    setRemoveError(null)
    setConfirmOpen(true)
  }

  const confirmRemove = async () => {
    if (!target || removing) return
    setRemoving(true)
    setRemoveError(null)
    try {
      await api.admin.deleteBlock(adminKey, target.id)
      setConfirmOpen(false)
      onRemoved(target)
      setTimeout(() => listHeadingRef.current?.focus(), 60)
    } catch (err) {
      if (err.status === 401) return onUnauthorized()
      if (err.status === 404) {
        // Already removed (e.g. in another tab): just bring the list up to date.
        setConfirmOpen(false)
        onRemoved(target, { alreadyGone: true })
        setTimeout(() => listHeadingRef.current?.focus(), 60)
      } else {
        setRemoveError(err.message)
      }
    } finally {
      setRemoving(false)
    }
  }

  return (
    <section id="blocks" aria-labelledby="blocks-title" className="mt-12 scroll-mt-20">
      <h2 id="blocks-title" className="text-lg font-semibold tracking-tight text-ink">
        Family blocks
      </h2>
      <p className="mt-1 text-sm text-ink-subtle">Blocked dates appear as booked to guests, so nobody can request them.</p>

      <Card className="mt-4 grid overflow-hidden lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <form onSubmit={submit} noValidate aria-labelledby="new-block-title" className="p-5 sm:p-6">
          <h3 id="new-block-title" className="text-[15px] font-semibold text-ink">
            Block dates
          </h3>
          <p className="mt-1 text-sm text-ink-subtle">No night limit, as far ahead as you like.</p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <Field
              type="date"
              label="From"
              value={from}
              min={todayIso || undefined}
              onChange={(e) => changeFrom(e.target.value)}
              error={attempted ? errors.from : undefined}
              hint="First night blocked"
              inputClassName="pr-2"
            />
            <Field
              type="date"
              label="To"
              value={to}
              min={from ? isoAddDays(from, 1) : todayIso ? isoAddDays(todayIso, 1) : undefined}
              onChange={(e) => {
                setTo(e.target.value)
                resetFeedback()
              }}
              error={attempted ? errors.to : undefined}
              hint="Free again from this day"
              inputClassName="pr-2"
            />
          </div>

          <Field
            className="mt-4"
            label="Note"
            optional
            value={note}
            maxLength={NOTE_MAX}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Diwali family gathering"
            hint="Only you see this."
          />

          {conflict && <ConflictPanel conflict={conflict} onFindBooking={onFindBooking} />}
          {formError && (
            <Alert tone="error" className="mt-4" title="Could not block these dates">
              {formError}
            </Alert>
          )}

          <Button type="submit" block className="mt-5" loading={saving}>
            {!saving && <CalendarX2 aria-hidden />}
            {nights ? `Block ${plural(nights, 'night', 'nights')}` : 'Block dates'}
          </Button>
        </form>

        <div className="border-t border-line p-5 sm:p-6 lg:border-l lg:border-t-0">
          <div className="flex items-baseline justify-between gap-3">
            <h3 ref={listHeadingRef} tabIndex={-1} className="rounded text-[15px] font-semibold text-ink">
              Upcoming blocks
            </h3>
            {!loading && blocks.length > 0 && (
              <span className="text-[13px] text-ink-subtle">{plural(blocks.length, 'block', 'blocks')}</span>
            )}
          </div>

          {loading ? (
            <div aria-busy="true" className="mt-3 divide-y divide-line">
              <span className="sr-only" role="status">
                Loading blocks
              </span>
              {[0, 1].map((i) => (
                <div key={i} className="flex items-center gap-3 py-3">
                  <Skeleton className="h-11 w-11 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-44" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </div>
              ))}
            </div>
          ) : blocks.length === 0 ? (
            <EmptyState
              icon={CalendarX2}
              title="No family blocks"
              description="Block dates when the family wants the house to themselves."
              className="py-10"
            />
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {blocks.map((bl) => (
                <BlockItem key={bl.id} block={bl} todayIso={todayIso} onRemove={askRemove} />
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        dismissible={!removing}
        size="sm"
        title="Remove this block?"
        description="These dates open up for guest requests again."
        initialFocusRef={cancelRef}
        footer={
          <>
            <Button ref={cancelRef} variant="secondary" onClick={() => setConfirmOpen(false)} disabled={removing}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmRemove} loading={removing}>
              Remove block
            </Button>
          </>
        }
      >
        {target && (
          <div className="rounded-lg bg-sand-50 p-3.5 ring-1 ring-inset ring-line">
            <p className="text-sm font-medium text-ink">
              <DateRange from={target.start_date} to={target.end_date} />
            </p>
            <p className="mt-0.5 text-[13px] text-ink-subtle">
              {plural(daysBetween(target.start_date, target.end_date), 'night', 'nights')}
              {target.note ? ` · ${target.note}` : ''}
            </p>
          </div>
        )}
        {removeError && (
          <Alert tone="error" className="mt-3">
            {removeError}
          </Alert>
        )}
      </Modal>
    </section>
  )
}

function DateTile({ value }) {
  const d = fromIso(value)
  return (
    <span aria-hidden className="grid h-11 w-11 shrink-0 place-content-center rounded-lg bg-sand-50 text-center ring-1 ring-inset ring-line">
      <span className="text-[10px] font-medium uppercase leading-none tracking-wide text-ink-subtle">
        {format(d, 'MMM')}
      </span>
      <span className="mt-1 text-base font-semibold leading-none tabular-nums text-ink">{d.getDate()}</span>
    </span>
  )
}

function BlockItem({ block: bl, todayIso, onRemove }) {
  const total = daysBetween(bl.start_date, bl.end_date)
  const started = todayIso && bl.start_date < todayIso
  const left = remainingNights(bl, todayIso)
  return (
    <li className="flex items-center gap-3 py-3">
      <DateTile value={bl.start_date} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-ink">
          <span className="whitespace-nowrap">
            <DateRange from={bl.start_date} to={bl.end_date} />
          </span>
          {started && <Badge>In progress</Badge>}
        </p>
        <p className="mt-0.5 line-clamp-2 break-words text-[13px] leading-5 text-ink-subtle">
          {started ? `${plural(left, 'night', 'nights')} left of ${total}` : plural(total, 'night', 'nights')}
          {bl.note ? ` · ${bl.note}` : ''}
        </p>
      </div>
      <IconButton
        label={`Remove block, ${nice(bl.start_date)} to ${nice(bl.end_date)}`}
        icon={Trash2}
        onClick={() => onRemove(bl)}
      />
    </li>
  )
}

function ConflictPanel({ conflict, onFindBooking }) {
  const n = conflict.conflicts.length
  return (
    <div role="alert" className="mt-4 rounded-lg bg-marigold-50 p-3.5 ring-1 ring-inset ring-marigold-200">
      <div className="flex gap-3">
        <TriangleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-marigold-700" />
        <div className="min-w-0 text-sm leading-5">
          <p className="font-medium text-sand-900">
            {n ? `These dates overlap ${plural(n, 'booking', 'bookings')}` : 'These dates are already blocked'}
          </p>
          <p className="mt-0.5 text-ink-muted">{conflict.detail}</p>
        </div>
      </div>
      {n > 0 && (
        <ul className="mt-3 space-y-2">
          {conflict.conflicts.map((c) => (
            <li
              key={c.reference}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-md bg-surface px-3 py-2.5 ring-1 ring-inset ring-line"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">
                  {c.guest_name} <span className="font-mono text-xs font-normal text-ink-subtle">{c.reference}</span>
                </p>
                <p className="text-[13px] text-ink-subtle">
                  <DateRange from={c.check_in} to={c.check_out} />
                </p>
              </div>
              <div className="flex items-center gap-1">
                <StatusPill status={c.status} />
                <Button size="sm" variant="ghost" onClick={() => onFindBooking(c.reference)} aria-label={`Show ${c.guest_name}'s booking in the list`}>
                  Show
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {n > 0 && conflict.overlapsBlock && <p className="mt-2 text-[13px] text-ink-muted">Some of these nights are also already blocked.</p>}
    </div>
  )
}
