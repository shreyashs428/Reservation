/* Small building blocks shared by the owner-area screens. */
import { House, Link2, Mail, MailCheck, Phone, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Badge, cx } from '../../components/ui'
import { nice } from '../../lib/dates'
import { clockTime, firstName, formatPhone } from './utils'

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const update = () => setMatches(m.matches)
    update()
    m.addEventListener('change', update)
    return () => m.removeEventListener('change', update)
  }, [query])
  return matches
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** "Wed, 16 Dec → Thu, 17 Dec", read by screen readers as "… to …". */
export function DateRange({ from, to }) {
  return (
    <>
      {nice(from)}
      <span aria-hidden> → </span>
      <span className="sr-only"> to </span>
      {nice(to)}
    </>
  )
}

/** Guest email and phone. `stacked` gives 40px tap targets for touch layouts. */
export function ContactLinks({ booking: b, stacked = false, className }) {
  if (!stacked) {
    return (
      <p className={cx('text-[13px] leading-5 text-ink-subtle', className)}>
        <a href={`mailto:${b.guest_email}`} className="break-all transition-colors hover:text-ink hover:underline">
          {b.guest_email}
        </a>
        <span aria-hidden className="mx-1.5">
          ·
        </span>
        <a href={`tel:${b.guest_phone}`} className="whitespace-nowrap transition-colors hover:text-ink hover:underline">
          {formatPhone(b.guest_phone)}
        </a>
      </p>
    )
  }
  const link = 'inline-flex min-h-10 min-w-0 items-center gap-2 text-[13px] text-ink-muted transition-colors hover:text-ink'
  return (
    <div className={cx('flex flex-wrap gap-x-5', className)}>
      <a href={`mailto:${b.guest_email}`} className={link}>
        <Mail aria-hidden className="h-4 w-4 shrink-0 text-ink-subtle" />
        <span className="break-all">{b.guest_email}</span>
      </a>
      <a href={`tel:${b.guest_phone}`} className={link}>
        <Phone aria-hidden className="h-4 w-4 shrink-0 text-ink-subtle" />
        <span className="whitespace-nowrap">{formatPhone(b.guest_phone)}</span>
      </a>
    </div>
  )
}

/** Arriving today / staying now / back-to-back badges. Returns null when there is nothing to flag. */
export function Flags({ booking: b, todayIso, className }) {
  if (b.status === 'REJECTED' || b.status === 'CANCELLED') return null
  if (todayIso && b.check_out <= todayIso) return null // the stay is over
  const staying = b.status === 'APPROVED' && todayIso && b.check_in < todayIso
  const adjacent = b.back_to_back || []
  if (!b.arriving_today && !staying && adjacent.length === 0) return null
  return (
    <div className={cx('space-y-1.5', className)}>
      <ul className="flex flex-wrap gap-1.5">
        {b.arriving_today && (
          <li>
            <Badge tone="brand" icon={Sun}>
              Arriving today
            </Badge>
          </li>
        )}
        {staying && (
          <li>
            <Badge icon={House}>Staying now</Badge>
          </li>
        )}
        {adjacent.length > 0 && (
          <li title={`The same guest also has ${adjacent.join(', ')} right next to these dates.`}>
            <Badge tone="accent" icon={Link2}>
              Back-to-back
            </Badge>
          </li>
        )}
      </ul>
      {adjacent.length > 0 && (
        <p className="text-xs leading-5 text-ink-subtle">
          Same guest, next to <span className="font-mono text-ink-muted">{adjacent.join(', ')}</span>
        </p>
      )}
    </div>
  )
}

/** The confirmation line, shown only for decisions made in this browser session. */
export function DecisionNote({ booking: b, decision, className }) {
  if (!decision || b.status === 'PENDING') return null
  const name = firstName(b.guest_name)
  const approved = b.status === 'APPROVED'
  return (
    <p
      id={`decision-${b.reference}`}
      tabIndex={-1}
      className={cx('flex items-start gap-1.5 rounded text-xs leading-5', approved ? 'text-forest-700' : 'text-ink-subtle', className)}
    >
      <MailCheck aria-hidden className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        {approved ? 'Approved' : 'Declined'} at {clockTime(decision.at)}.{' '}
        {approved ? `${name} has been emailed.` : `${name} has been emailed your reason.`}
      </span>
    </p>
  )
}
