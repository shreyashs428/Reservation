import { CalendarCheck, CalendarClock, CalendarX2, CloudOff, Inbox, LogOut, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Button, Card, EmptyState, Page, PageHeader, Skeleton, Stat, cx } from '../../components/ui'
import { api } from '../../lib/api'
import { iso, nice, plural } from '../../lib/dates'
import { useConfig } from '../../lib/useConfig'
import Blocks from './Blocks'
import RejectDialog from './RejectDialog'
import Requests from './Requests'
import Toast from './Toast'
import { prefersReducedMotion } from './parts'
import { byStart, clockTime, daysBetween, longDay, summarize, newestFirst } from './utils'

const REFRESH_AFTER_CHANGE_MS = 600
const STALE_AFTER_MS = 30_000

const without = (key) => (map) => {
  if (!(key in map)) return map
  const next = { ...map }
  delete next[key]
  return next
}

const focusSoon = (id) => setTimeout(() => document.getElementById(id)?.focus(), 80)

export default function Dashboard({ adminKey, onLogout }) {
  const { config, error: configError } = useConfig()
  // The farmhouse's "today" (Asia/Kolkata) from the API; the browser's date only if config failed.
  const todayIso = config?.today || (configError ? iso(new Date()) : null)

  const [bookings, setBookings] = useState([])
  const [blocks, setBlocks] = useState([])
  const [phase, setPhase] = useState('loading') // loading | ready | error
  const [loadError, setLoadError] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [updatedAt, setUpdatedAt] = useState(null)

  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [sticky, setSticky] = useState(() => new Set())
  const [decisions, setDecisions] = useState({}) // reference -> { status, at, booking }, this session only
  const [busy, setBusy] = useState({}) // reference -> 'approve'
  const [notes, setNotes] = useState({}) // reference -> { tone, text }

  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const searchRef = useRef(null)
  const requestId = useRef(0)
  const lastLoaded = useRef(0)
  const refreshTimer = useRef(null)

  const signOut = useCallback(() => onLogout('expired'), [onLogout])

  const refresh = useCallback(async () => {
    const id = ++requestId.current
    setRefreshing(true)
    try {
      const [bk, bl] = await Promise.all([api.admin.bookings(adminKey), api.admin.blocks(adminKey)])
      if (id !== requestId.current) return
      setBookings(bk)
      setBlocks(bl)
      setPhase('ready')
      setLoadError(null)
      setUpdatedAt(new Date())
      lastLoaded.current = Date.now()
    } catch (e) {
      if (id !== requestId.current) return
      if (e.status === 401) {
        signOut()
        return
      }
      setLoadError(e)
      setPhase((p) => (p === 'ready' ? 'ready' : 'error'))
    } finally {
      if (id === requestId.current) setRefreshing(false)
    }
  }, [adminKey, signOut])

  useEffect(() => {
    refresh()
    return () => clearTimeout(refreshTimer.current)
  }, [refresh])

  // Coming back to the tab after a while: fetch again so new requests show up.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastLoaded.current > STALE_AFTER_MS) refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  // "/" focuses the search box (unless typing somewhere or a dialog is open).
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return
      const t = e.target
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      if (document.querySelector('[role="dialog"]')) return
      if (!searchRef.current) return
      e.preventDefault()
      searchRef.current.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const refreshSoon = useCallback(() => {
    clearTimeout(refreshTimer.current)
    refreshTimer.current = setTimeout(refresh, REFRESH_AFTER_CHANGE_MS)
  }, [refresh])

  const notify = useCallback((t) => setToast({ id: `${Date.now()}-${Math.random()}`, tone: 'success', ...t }), [])
  const dismissToast = useCallback(() => setToast(null), [])

  // Every request from the server (all statuses, past ones too) plus decisions made in this session,
  // newest request first.
  const list = useMemo(() => {
    const onServer = new Set(bookings.map((b) => b.reference))
    const merged = bookings.map((b) => {
      const d = decisions[b.reference]
      return d && b.status === 'PENDING' ? { ...b, ...d.booking, status: d.status } : b
    })
    for (const [ref, d] of Object.entries(decisions)) {
      if (!onServer.has(ref)) merged.push(d.booking)
    }
    return merged.sort(newestFirst)
  }, [bookings, decisions])

  const stats = useMemo(() => summarize(list, blocks, todayIso), [list, blocks, todayIso])

  const recordDecision = (b, status, extra = {}) => {
    const decided = { status, decided_at: new Date().toISOString(), ...extra }
    setBookings((all) => all.map((x) => (x.reference === b.reference ? { ...x, ...decided } : x)))
    setDecisions((d) => ({ ...d, [b.reference]: { status, at: new Date(), booking: { ...b, ...decided } } }))
    setSticky((s) => new Set(s).add(b.reference))
    setNotes(without(b.reference))
    refreshSoon()
  }

  // 409 ALREADY_DECIDED: someone answered elsewhere (usually the email link). Show the real status.
  const alreadyDecided = (b, err) => {
    const status = err.data.status
    setBookings((all) => all.map((x) => (x.reference === b.reference ? { ...x, status } : x)))
    setSticky((s) => new Set(s).add(b.reference))
    setNotes((n) => ({ ...n, [b.reference]: { tone: 'warn', text: status === 'CANCELLED' ? 'The guest cancelled this request. The dates are free again.' : `${err.message} It may have been answered from the email link.` } }))
    notify({
      tone: 'warn',
      title: status === 'CANCELLED' ? 'Cancelled by the guest' : 'Already answered',
      body:
        status === 'CANCELLED'
          ? `${b.guest_name} cancelled this request, so there is nothing to decide. The dates are free again.`
          : `${b.guest_name}'s request was already ${status === 'APPROVED' ? 'approved' : 'declined'}.`,
    })
    refreshSoon()
  }

  const approve = async (b) => {
    if (busy[b.reference]) return
    setBusy((m) => ({ ...m, [b.reference]: 'approve' }))
    setNotes(without(b.reference))
    try {
      const res = await api.admin.approve(adminKey, b.reference)
      recordDecision(b, res?.status || 'APPROVED')
      notify({ title: `Approved ${b.guest_name}`, body: `A confirmation email is on its way to ${b.guest_email}.` })
      focusSoon(`decision-${b.reference}`)
    } catch (err) {
      if (err.status === 401) return signOut()
      if (err.status === 409 && err.data?.status) {
        alreadyDecided(b, err)
        focusSoon(`note-${b.reference}`)
      } else {
        setNotes((n) => ({ ...n, [b.reference]: { tone: 'error', text: err.message } }))
      }
    } finally {
      setBusy(without(b.reference))
    }
  }

  const openReject = (b) => {
    setNotes(without(b.reference))
    setRejectTarget(b)
    setRejectOpen(true)
  }

  const onRejected = (b, status, reason) => {
    setRejectOpen(false)
    recordDecision(b, status, reason ? { rejection_reason: reason } : {})
    notify({ title: `Declined ${b.guest_name}'s request`, body: `Your reason was emailed to ${b.guest_email}. The dates are open again.` })
    focusSoon(`decision-${b.reference}`)
  }

  const onRejectConflict = (b, err) => {
    setRejectOpen(false)
    alreadyDecided(b, err)
    focusSoon(`note-${b.reference}`)
  }

  const changeFilter = (f) => {
    setFilter(f)
    setSticky(new Set())
  }

  // From the block conflict panel: show that booking in the list.
  const findBooking = (reference) => {
    setFilter('all')
    setSticky(new Set())
    setQuery(reference)
    requestAnimationFrame(() => {
      document.getElementById('requests')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
      searchRef.current?.focus({ preventScroll: true })
    })
  }

  const onBlockCreated = (block) => {
    setBlocks((all) => [...all.filter((x) => x.id !== block.id), block].sort(byStart))
    notify({
      title: `Blocked ${plural(daysBetween(block.start_date, block.end_date), 'night', 'nights')} for the family`,
      body: `${nice(block.start_date)} to ${nice(block.end_date)} now shows as booked to guests.`,
    })
    refreshSoon()
  }

  const onBlockRemoved = (block, { alreadyGone = false } = {}) => {
    setBlocks((all) => all.filter((x) => x.id !== block.id))
    notify({
      tone: alreadyGone ? 'info' : 'success',
      title: alreadyGone ? 'That block was already removed' : 'Block removed',
      body: `${nice(block.start_date)} to ${nice(block.end_date)} is open for requests again.`,
    })
    refreshSoon()
  }

  const loading = phase === 'loading'

  return (
    <Page className="container-page pb-4 pt-8 sm:pt-10">
      <PageHeader
        eyebrow={todayIso ? longDay(todayIso) : 'Owner area'}
        title="Bookings"
        description="Reply to new requests, see who is coming and block dates for the family."
        actions={
          <>
            <Button variant="secondary" onClick={() => !refreshing && refresh()} aria-busy={refreshing || undefined}>
              <RefreshCw aria-hidden className={cx(refreshing && 'animate-spin')} />
              Refresh
            </Button>
            <Button variant="ghost" onClick={() => onLogout()}>
              <LogOut aria-hidden />
              Log out
            </Button>
          </>
        }
      />

      {phase === 'error' ? (
        <Card className="mt-8">
          <div role="alert">
            <EmptyState
              icon={CloudOff}
              title="Could not load your bookings"
              description={loadError?.message}
              action={
                <Button onClick={() => refresh()} loading={refreshing}>
                  Try again
                </Button>
              }
            />
          </div>
        </Card>
      ) : (
        <>
          {loadError && (
            <Alert
              tone="error"
              className="mt-8"
              title="Could not refresh"
              action={
                <Button size="sm" variant="secondary" onClick={() => refresh()} loading={refreshing}>
                  Retry
                </Button>
              }
            >
              {loadError.message}
              {updatedAt ? ` Showing what was loaded at ${clockTime(updatedAt)}.` : ''}
            </Alert>
          )}

          <Stats loading={loading || !todayIso} stats={stats} />

          <Requests
            list={list}
            loading={loading}
            todayIso={todayIso}
            updatedAt={updatedAt}
            filter={filter}
            onFilterChange={changeFilter}
            query={query}
            onQueryChange={setQuery}
            searchRef={searchRef}
            sticky={sticky}
            decisions={decisions}
            busy={busy}
            notes={notes}
            onDismissNote={(ref) => setNotes(without(ref))}
            onApprove={approve}
            onReject={openReject}
          />

          <Blocks
            blocks={blocks}
            loading={loading}
            todayIso={todayIso}
            adminKey={adminKey}
            onCreated={onBlockCreated}
            onRemoved={onBlockRemoved}
            onUnauthorized={signOut}
            onFindBooking={findBooking}
          />
        </>
      )}

      <RejectDialog
        key={rejectTarget?.reference || 'none'}
        open={rejectOpen}
        booking={rejectTarget}
        adminKey={adminKey}
        onClose={() => setRejectOpen(false)}
        onRejected={onRejected}
        onAlreadyDecided={onRejectConflict}
        onUnauthorized={signOut}
      />
      <Toast toast={toast} onDismiss={dismissToast} />
    </Page>
  )
}

function Stats({ loading, stats }) {
  if (loading) {
    return (
      <div aria-hidden className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="p-4">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-3 h-7 w-10" />
            <Skeleton className="mt-2 h-3 w-28" />
          </Card>
        ))}
      </div>
    )
  }
  const soonHint =
    stats.soon === 0
      ? 'No arrivals this week'
      : [stats.soonConfirmed && `${stats.soonConfirmed} confirmed`, stats.soonPending && `${stats.soonPending} awaiting reply`]
          .filter(Boolean)
          .join(' · ')
  return (
    <section aria-label="Summary" className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Stat
        label="Pending requests"
        value={stats.pending}
        tone="accent"
        icon={Inbox}
        hint={stats.pending ? 'Waiting for your reply' : 'All caught up'}
      />
      <Stat label="Arriving in the next 7 days" value={stats.soon} icon={CalendarClock} hint={soonHint} />
      <Stat
        label="Confirmed upcoming"
        value={stats.confirmed}
        tone="brand"
        icon={CalendarCheck}
        hint={stats.nextConfirmed ? `Next: ${nice(stats.nextConfirmed.check_in)}` : 'None yet'}
      />
      <Stat
        label="Nights blocked for family"
        value={stats.blockedNights}
        icon={CalendarX2}
        hint={stats.blockCount ? `Across ${plural(stats.blockCount, 'block', 'blocks')}` : 'No blocks yet'}
      />
    </section>
  )
}
