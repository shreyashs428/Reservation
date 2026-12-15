import { Compass, Landmark, Leaf, Route, Sparkles, UtensilsCrossed } from 'lucide-react'

/** Category order, labels, icons and badge tones for the nearby guide. */
export const CATEGORIES = [
  { value: 'heritage', label: 'Heritage', icon: Landmark, tone: 'accent' },
  { value: 'spiritual', label: 'Spiritual', icon: Sparkles, tone: 'accent' },
  { value: 'nature', label: 'Nature', icon: Leaf, tone: 'brand' },
  { value: 'family', label: 'Family', icon: Compass, tone: 'neutral' },
  { value: 'food', label: 'Food', icon: UtensilsCrossed, tone: 'neutral' },
  { value: 'daytrip', label: 'Day trips', icon: Route, tone: 'brand' },
]

export const CATEGORY = Object.fromEntries(CATEGORIES.map((c) => [c.value, c]))

export const SORTS = [
  { value: 'near', label: 'Nearest' },
  { value: 'az', label: 'A–Z' },
]

/** "1-2 hours" -> "1–2 hours", "Nov-Feb" -> "Nov–Feb" for display. */
export const dashed = (s) => (s ? s.replace(/(\w)-(\w)/g, '$1–$2') : s)

const norm = (s) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

/** True when every word of the query appears in the place's name, area or summary. */
export function matchesPlace(place, query) {
  const words = norm(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = norm(`${place.name} ${place.area} ${place.summary}`)
  return words.every((w) => hay.includes(w))
}
