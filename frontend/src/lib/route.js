/*
  Road route between two points from the public OSRM demo server (free, no key).
  It is best effort: on any failure the page falls back to a straight line.
*/
const OSRM = 'https://router.project-osrm.org/route/v1/driving'

/** Returns { coordinates: [[lng, lat]...], km, minutes } or null. */
export async function roadRoute(from, to, { timeoutMs = 8000 } = {}) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const url = `${OSRM}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) return null
    const data = await res.json()
    const r = data?.routes?.[0]
    if (data?.code !== 'Ok' || !r?.geometry?.coordinates?.length) return null
    return { coordinates: r.geometry.coordinates, km: r.distance / 1000, minutes: Math.round(r.duration / 60) }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
