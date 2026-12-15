/* Pure helpers for the owner area. Dates are ISO strings ("yyyy-MM-dd") as the API sends them. */
import { addDays, differenceInCalendarDays, format } from 'date-fns'
import { fromIso, iso } from '../../lib/dates'

/** sessionStorage key for the owner password: remembered until the browser tab is closed. */
export const SESSION_KEY = 'vr_admin_key'

export function readKey() {
  try {
    return sessionStorage.getItem(SESSION_KEY) || ''
  } catch {
    return ''
  }
}

export function saveKey(key) {
  try {
    sessionStorage.setItem(SESSION_KEY, key)
  } catch {
    /* Storage unavailable (private mode): stay signed in for this page view only. */
  }
}

export function clearKey() {
  try {
    sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
}

export const REASON_MIN = 5
export const REASON_MAX = 500
export const NOTE_MAX = 200
export const BLOCK_MAX_NIGHTS = 366

export const firstName = (name = '') => name.trim().split(/\s+/)[0] || name

/** Indian mobile numbers as "98200 12345" or "+91 98200 12345"; anything else unchanged. */
export function formatPhone(phone = '') {
  const m = /^(\+91)?(\d{5})(\d{5})$/.exec(phone)
  return m ? [m[1], m[2], m[3]].filter(Boolean).join(' ') : phone
}

export const isoAddDays = (s, n) => iso(addDays(fromIso(s), n))
export const daysBetween = (a, b) => differenceInCalendarDays(fromIso(b), fromIso(a))
export const longDay = (s) => format(fromIso(s), 'EEEE, d MMMM')
export const clockTime = (d) => format(d, 'h:mm a')

/** "Today", "Tomorrow", "In 5 days" for a check-in date, relative to the farmhouse's today. */
export function arrivalLabel(checkIn, todayIso) {
  if (!todayIso) return null
  const d = daysBetween(todayIso, checkIn)
  if (d === 0) return 'Today'
  if (d === 1) return 'Tomorrow'
  if (d > 1) return `In ${d} days`
  return d === -1 ? 'Began yesterday' : `Began ${-d} days ago`
}

/** Search by guest name, email, phone (digits only, with or without +91) or reference. */
export function matchesQuery(b, query) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const text = `${b.guest_name} ${b.guest_email} ${b.reference}`.toLowerCase()
  if (text.includes(q)) return true
  const digits = q.replace(/\D/g, '')
  if (digits.length < 3) return false
  const phone = b.guest_phone.replace(/\D/g, '')
  return phone.includes(digits) || `91${phone}`.includes(digits)
}

/** Nights of a block that are still ahead (a block may have started before today). */
export function remainingNights(block, todayIso) {
  const start = todayIso && block.start_date < todayIso ? todayIso : block.start_date
  return Math.max(0, daysBetween(start, block.end_date))
}

export const byStart = (a, b) => a.start_date.localeCompare(b.start_date) || a.id - b.id

export function validateBlockRange(from, to, todayIso) {
  const errors = {}
  if (!from) errors.from = 'Pick the first night to block.'
  else if (todayIso && from < todayIso) errors.from = 'This date is in the past.'
  if (!to) errors.to = 'Pick the day the house is free again.'
  else if (from && to <= from) errors.to = 'Pick a date after the start.'
  else if (from && daysBetween(from, to) > BLOCK_MAX_NIGHTS) errors.to = 'A single block can be at most one year.'
  return errors
}

/** Figures for the stat tiles, computed from the lists the dashboard already has. */
export function summarize(list, blocks, todayIso) {
  const pending = list.filter((b) => b.status === 'PENDING')
  const confirmed = list.filter((b) => b.status === 'APPROVED')
  const weekEnd = todayIso ? isoAddDays(todayIso, 7) : null
  const soon = todayIso
    ? list.filter((b) => (b.status === 'PENDING' || b.status === 'APPROVED') && b.check_in >= todayIso && b.check_in < weekEnd)
    : []
  const nextConfirmed = confirmed.find((b) => !todayIso || b.check_in >= todayIso) || null
  const blockedNights = blocks.reduce((sum, bl) => sum + remainingNights(bl, todayIso), 0)
  return {
    pending: pending.length,
    confirmed: confirmed.length,
    soon: soon.length,
    soonConfirmed: soon.filter((b) => b.status === 'APPROVED').length,
    soonPending: soon.filter((b) => b.status === 'PENDING').length,
    nextConfirmed,
    blockedNights,
    blockCount: blocks.length,
  }
}
