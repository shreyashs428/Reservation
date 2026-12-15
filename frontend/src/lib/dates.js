import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'

/** Local-date ISO string (never via toISOString, which shifts to UTC). */
export const iso = (d) => format(d, 'yyyy-MM-dd')
export const fromIso = (s) => parseISO(s)

export const nice = (d) => format(typeof d === 'string' ? fromIso(d) : d, 'EEE, d MMM')
export const niceLong = (d) => format(typeof d === 'string' ? fromIso(d) : d, 'EEEE, d MMMM yyyy')

export const nightsBetween = (a, b) => differenceInCalendarDays(b, a)

export function* eachNight(start, end) {
  for (let d = start; d < end; d = addDays(d, 1)) yield d
}

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
