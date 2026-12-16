import { ArrowDownUp, Ban, CalendarCheck, CalendarDays, Check, CheckCheck, Clock3, History, Inbox, MessageSquareX, Search, SearchX, X } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { Alert, Button, Card, EmptyState, Field, IconButton, Kbd, Segmented, Skeleton, StatusPill, cx } from '../../components/ui'
import { plural } from '../../lib/dates'
import { ContactLinks, DateRange, DecisionNote, Flags, useMediaQuery } from './parts'
import { arrivalLabel, clockTime, matchesQuery, requestedAt } from './utils'

const FILTERS = {
  all: () => true,
  pending: (b) => b.status === 'PENDING',
  confirmed: (b) => b.status === 'APPROVED',
  rejected: (b) => b.status === 'REJECTED',
}

// The owner sees plain words; guests see the gentler "Not confirmed".
const OWNER_LABELS = { REJECTED: 'Rejected', APPROVED: 'Confirmed', PENDING: 'Awaiting reply' }

const isPast = (b, todayIso) => (todayIso ? b.check_out <= todayIso : !!b.past)
// A request can be answered only while it is pending and its stay hasn't ended.
const canAnswer = (b, todayIso) => b.status === 'PENDING' && !isPast(b, todayIso)

export default function Requests({
  list,
  loading,
  todayIso,
  updatedAt,
  filter,
  onFilterChange,
  query,
  onQueryChange,
  searchRef,
  sticky,
  decisions,
  busy,
  notes,
  onDismissNote,
  onApprove,
  onReject,
}) {
  // The list scrolls inside its own panel; start it at the top whenever the filter or search changes.
  const listRef = useRef(null)
  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 })
  }, [filter, query])

  const desktop = useMediaQuery('(min-width: 1024px)')

  const matching = useMemo(() => list.filter((b) => matchesQuery(b, query)), [list, query])
  // Rows decided in this session stay put until the filter changes, so nothing jumps away under the cursor.
  const visible = matching.filter((b) => FILTERS[filter](b) || sticky.has(b.reference))
  const counts = loading
    ? {}
    : {
        all: matching.length,
        pending: matching.filter(FILTERS.pending).length,
        confirmed: matching.filter(FILTERS.confirmed).length,
        rejected: matching.filter(FILTERS.rejected).length,
      }

  const rowProps = { todayIso, decisions, busy, notes, onDismissNote, onApprove, onReject }

  return (
    <section id="requests" aria-labelledby="requests-title" className="mt-12 scroll-mt-20">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h2 id="requests-title" className="text-lg font-semibold tracking-tight text-ink">
            Requests
          </h2>
          <p className="mt-1 text-sm text-ink-subtle">Every request, newest first: waiting for your reply, confirmed, rejected and past stays.</p>
        </div>
        {updatedAt && (
          <p aria-live="polite" className="sr-only text-xs text-ink-subtle sm:not-sr-only">
            Updated {clockTime(updatedAt)}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Segmented
          label="Show requests"
          value={filter}
          onChange={onFilterChange}
          options={[
            { value: 'all', label: 'All', count: counts.all },
            { value: 'pending', label: 'Pending', count: counts.pending },
            { value: 'confirmed', label: 'Confirmed', count: counts.confirmed },
            { value: 'rejected', label: 'Rejected', count: counts.rejected },
          ]}
          className="grid! w-full grid-cols-2 gap-1 sm:flex! sm:gap-0.5 md:w-auto [&_.tabular-nums]:text-ink-subtle [&>button]:flex-1 [&>button]:justify-center"
        />
        <div className="relative w-full md:w-80">
          <Field
            ref={searchRef}
            type="search"
            icon={Search}
            aria-label="Search requests by name, email, phone or reference"
            placeholder="Search name, email, phone or ref"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && query) {
                e.preventDefault()
                onQueryChange('')
              }
            }}
            inputClassName="pr-10 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                onQueryChange('')
                searchRef.current?.focus()
              }}
              aria-label="Clear search"
              className="absolute right-0 top-0 grid h-10 w-10 place-items-center rounded-lg text-ink-subtle transition-colors duration-150 hover:text-ink"
            >
              <X aria-hidden className="h-4 w-4" />
            </button>
          ) : (
            <span className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 lg:inline-flex">
              <Kbd>/</Kbd>
            </span>
          )}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {loading ? '' : `${plural(visible.length, 'request', 'requests')} shown${query.trim() ? ` for “${query.trim()}”` : ''}.`}
      </p>

      <div className="mt-4">
        {loading ? (
          <RequestsSkeleton desktop={desktop} />
        ) : visible.length === 0 ? (
          <Card>
            <Empty list={list} filter={filter} query={query} onClear={() => onQueryChange('')} />
          </Card>
        ) : desktop ? (
          <Card className="relative overflow-hidden">
            <div
              ref={listRef}
              role="region"
              tabIndex={0}
              aria-label="Booking requests"
              className="scroll-panel max-h-[min(640px,70vh)] overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2"
            >
              <table className="w-full text-left text-sm">
                <caption className="sr-only">All booking requests, newest first</caption>
                <thead className="sticky top-0 z-10 bg-sand-25 text-[13px] text-ink-subtle shadow-[inset_0_-1px_0_var(--color-sand-200)]">
                  <tr>
                    <th scope="col" className="w-[30%] py-2.5 pl-5 pr-4 font-medium">
                      Guest
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Stay
                    </th>
                    <th scope="col" className="w-[28%] px-4 py-2.5 font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Flags
                    </th>
                    <th scope="col" className="py-2.5 pl-4 pr-5 text-right font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                {visible.map((b) => (
                  <BookingRow key={b.reference} booking={b} {...rowProps} />
                ))}
              </table>
            </div>
          </Card>
        ) : (
          <div className="relative rounded-2xl border border-sand-200 bg-sand-50/70 shadow-inner">
            <div
              ref={listRef}
              role="region"
              tabIndex={0}
              aria-label="Booking requests"
              className="scroll-panel max-h-[68svh] overflow-y-auto rounded-2xl p-2.5 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <ul className="space-y-3">
                {visible.map((b) => (
                  <BookingCard key={b.reference} booking={b} {...rowProps} />
                ))}
              </ul>
            </div>
            {visible.length > 2 && (
              <div aria-hidden className="pointer-events-none absolute inset-x-1 bottom-0 h-8 rounded-b-2xl bg-gradient-to-t from-sand-50 to-transparent" />
            )}
          </div>
        )}
        {!loading && visible.length > 2 && (
          <p className="mt-2 flex items-center justify-center gap-1.5 text-[12px] text-ink-subtle">
            <ArrowDownUp aria-hidden className="h-3.5 w-3.5" />
            Scroll inside the list to see every request
          </p>
        )}
      </div>
    </section>
  )
}

function Empty({ list, filter, query, onClear }) {
  if (list.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title="No requests yet"
        description="New requests show up here as soon as a guest sends one. You also get an email for each."
      />
    )
  }
  if (query.trim()) {
    return (
      <EmptyState
        icon={SearchX}
        title={`No matches for “${query.trim()}”`}
        description="Try a name, email, phone number or a reference like VR-AB234."
        action={
          <Button variant="secondary" onClick={onClear}>
            Clear search
          </Button>
        }
      />
    )
  }
  if (filter === 'pending') {
    return <EmptyState icon={CheckCheck} title="No pending requests" description="You are all caught up. New requests will appear here." />
  }
  if (filter === 'rejected') {
    return <EmptyState icon={MessageSquareX} title="No rejected requests" description="Requests you reject show up here with your reason." />
  }
  return <EmptyState icon={CalendarCheck} title="No confirmed stays yet" description="Requests you approve show up here." />
}

function Stay({ booking: b, todayIso }) {
  const closed = b.status === 'REJECTED' || b.status === 'CANCELLED'
  const when = isPast(b, todayIso)
    ? b.status === 'APPROVED'
      ? 'Stay over'
      : 'Dates passed'
    : closed
      ? null
      : arrivalLabel(b.check_in, todayIso)
  return (
    <>
      <p className="whitespace-nowrap text-ink">
        <DateRange from={b.check_in} to={b.check_out} />
      </p>
      <p className="mt-0.5 text-[13px] text-ink-subtle">
        {plural(b.nights, 'night', 'nights')}
        {when && (
          <>
            <span aria-hidden> · </span>
            <span className="sr-only">, </span>
            {when}
          </>
        )}
      </p>
    </>
  )
}

function Actions({ booking: b, busy, onApprove, onReject, size }) {
  const approving = busy === 'approve'
  return (
    <>
      <Button
        variant="danger-outline"
        size={size}
        disabled={!!busy}
        onClick={() => onReject(b)}
        aria-label={`Reject request from ${b.guest_name}`}
      >
        <X aria-hidden />
        Reject
      </Button>
      <Button size={size} loading={approving} disabled={!!busy} onClick={() => onApprove(b)} aria-label={`Approve request from ${b.guest_name}`}>
        {!approving && <Check aria-hidden />}
        Approve
      </Button>
    </>
  )
}

/** When the guest asked, and for a rejected request the reason the guest was sent. */
function RequestMeta({ booking: b, todayIso, className }) {
  const asked = requestedAt(b.created_at)
  const pendingPast = b.status === 'PENDING' && isPast(b, todayIso)
  if (!asked && !b.rejection_reason && !pendingPast && b.status !== 'CANCELLED') return null
  return (
    <div className={cx('space-y-1.5 text-[13px] leading-5', className)}>
      {asked && (
        <p className="flex items-center gap-1.5 text-ink-subtle">
          <Clock3 aria-hidden className="h-3.5 w-3.5 shrink-0" />
          <span>Requested {asked}</span>
        </p>
      )}
      {b.status === 'REJECTED' && b.rejection_reason && (
        <p className="rounded-lg bg-clay-50 px-3 py-2 text-clay-900 ring-1 ring-inset ring-clay-200">
          <span className="font-medium">Reason sent: </span>
          <span className="break-words">{b.rejection_reason}</span>
        </p>
      )}
      {b.status === 'CANCELLED' && (
        <p className="flex items-center gap-1.5 text-ink-subtle">
          <Ban aria-hidden className="h-3.5 w-3.5 shrink-0" />
          <span>The guest cancelled this request.</span>
        </p>
      )}
      {pendingPast && (
        <p className="flex items-center gap-1.5 text-ink-subtle">
          <History aria-hidden className="h-3.5 w-3.5 shrink-0" />
          <span>Never answered, and the dates have passed.</span>
        </p>
      )}
    </div>
  )
}

function RowNote({ id, note, onDismiss }) {
  return (
    <div id={id} tabIndex={-1} className="rounded-lg">
      <Alert
        tone={note.tone}
        action={<IconButton label="Dismiss message" icon={X} size="sm" onClick={onDismiss} className="-my-1 -mr-1.5" />}
      >
        {note.text}
      </Alert>
    </div>
  )
}

function BookingRow({ booking: b, todayIso, decisions, busy, notes, onDismissNote, onApprove, onReject }) {
  const pending = canAnswer(b, todayIso)
  const muted = b.status === 'REJECTED' || b.status === 'CANCELLED' || isPast(b, todayIso)
  const note = notes[b.reference]
  return (
    <tbody className={cx('border-t border-line', pending && 'bg-marigold-50/40', muted && 'bg-sand-25')}>
      <tr className="align-top">
        <th scope="row" className="relative py-4 pl-5 pr-4 text-left font-normal">
          {pending && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-marigold-400" />}
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-medium text-ink">{b.guest_name}</span>
            <span className="font-mono text-xs text-ink-subtle">{b.reference}</span>
          </p>
          <ContactLinks booking={b} className="mt-0.5" />
          {b.comments && (
            <p className="mt-2 line-clamp-2 max-w-[52ch] text-[13px] leading-5 text-ink-muted" title={b.comments}>
              “{b.comments}”
            </p>
          )}
        </th>
        <td className="px-4 py-4">
          <Stay booking={b} todayIso={todayIso} />
        </td>
        <td className="px-4 py-4">
          <StatusPill status={b.status} label={OWNER_LABELS[b.status]} tone={b.status === 'REJECTED' ? 'danger' : undefined} />
          <DecisionNote booking={b} decision={decisions[b.reference]} className="mt-2 max-w-[24ch]" />
          <RequestMeta booking={b} todayIso={todayIso} className="mt-2 max-w-[36ch]" />
        </td>
        <td className="px-4 py-4">
          <Flags booking={b} todayIso={todayIso} />
        </td>
        <td className="py-4 pl-4 pr-5">
          {pending && (
            <div className="flex justify-end gap-2">
              <Actions booking={b} busy={busy[b.reference]} onApprove={onApprove} onReject={onReject} size="sm" />
            </div>
          )}
        </td>
      </tr>
      {note && (
        <tr>
          <td colSpan={5} className="px-5 pb-4">
            <RowNote id={`note-${b.reference}`} note={note} onDismiss={() => onDismissNote(b.reference)} />
          </td>
        </tr>
      )}
    </tbody>
  )
}

function BookingCard({ booking: b, todayIso, decisions, busy, notes, onDismissNote, onApprove, onReject }) {
  const pending = canAnswer(b, todayIso)
  const muted = b.status === 'REJECTED' || b.status === 'CANCELLED' || isPast(b, todayIso)
  const note = notes[b.reference]
  const titleId = `guest-${b.reference}`
  return (
    <li>
      <article
        aria-labelledby={titleId}
        className={cx(
          'relative overflow-hidden rounded-xl border shadow-xs',
          pending ? 'border-marigold-200 bg-surface' : muted ? 'border-line bg-sand-25' : 'border-line bg-surface',
        )}
      >
        {pending && <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-marigold-400" />}
        <div className="p-4 sm:p-5">
          {/* On narrow phones the status pill drops under the name instead of squeezing it. */}
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <div className="min-w-0 flex-1 basis-44">
              <h3 id={titleId} className="text-[15px] font-semibold leading-6 text-ink">
                {b.guest_name}
              </h3>
              <p className="font-mono text-xs text-ink-subtle">{b.reference}</p>
            </div>
            <StatusPill status={b.status} label={OWNER_LABELS[b.status]} tone={b.status === 'REJECTED' ? 'danger' : undefined} className="mt-0.5 shrink-0" />
          </div>

          <div className="mt-4 flex items-start gap-2.5 text-sm">
            <CalendarDays aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" />
            <div className="min-w-0">
              <Stay booking={b} todayIso={todayIso} />
            </div>
          </div>

          <Flags booking={b} todayIso={todayIso} className="mt-3" />

          {b.comments && <p className="mt-3 rounded-lg bg-sand-50 px-3 py-2 text-[13px] leading-5 text-ink-muted">“{b.comments}”</p>}

          <ContactLinks booking={b} stacked className="mt-1.5" />

          <DecisionNote booking={b} decision={decisions[b.reference]} className="mt-1" />
          <RequestMeta booking={b} todayIso={todayIso} className="mt-3" />
          {note && (
            <div className="mt-3">
              <RowNote id={`note-${b.reference}`} note={note} onDismiss={() => onDismissNote(b.reference)} />
            </div>
          )}
        </div>

        {pending && (
          <div className="grid grid-cols-2 gap-2 border-t border-line bg-sand-25 px-4 py-3 sm:flex sm:justify-end sm:px-5">
            <Actions booking={b} busy={busy[b.reference]} onApprove={onApprove} onReject={onReject} size="md" />
          </div>
        )}
      </article>
    </li>
  )
}

function RequestsSkeleton({ desktop }) {
  if (desktop) {
    return (
      <Card className="overflow-hidden" aria-busy="true">
        <span className="sr-only" role="status">
          Loading requests
        </span>
        <div className="h-10 border-b border-line bg-sand-25" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-start gap-6 border-b border-line px-5 py-4 last:border-b-0">
            <div className="w-[34%] space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-56" />
            </div>
            <div className="w-[20%] space-y-2">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-5 w-28" />
            <div className="ml-auto flex gap-2">
              <Skeleton className="h-8 w-20" />
              <Skeleton className="h-8 w-24" />
            </div>
          </div>
        ))}
      </Card>
    )
  }
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">
        Loading requests
      </span>
      <ul className="space-y-3">
        {[0, 1, 2].map((i) => (
          <li key={i}>
            <Card className="p-4">
              <div className="flex justify-between">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-5 w-24" />
              </div>
              <Skeleton className="mt-2 h-3 w-16" />
              <Skeleton className="mt-4 h-4 w-48" />
              <Skeleton className="mt-2 h-3 w-24" />
              <Skeleton className="mt-4 h-10 w-full" />
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}

