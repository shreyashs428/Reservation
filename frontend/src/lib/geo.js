/** Ahmedabad city centre, used for distances until the farmhouse's exact pin is configured. */
export const CITY_CENTRE = { lat: 23.0225, lng: 72.5714, label: 'Ahmedabad city centre', exact: false }

/** Where distances are measured from: the farmhouse pin if configured, else the city centre. */
export function originFromConfig(config) {
  const lat = config?.property_lat
  const lng = config?.property_lng
  if (typeof lat === 'number' && typeof lng === 'number') {
    return { lat, lng, label: config?.property_name || '74, Vrindavan', exact: true }
  }
  return CITY_CENTRE
}

/** Great-circle distance in kilometres (haversine). Road distance is usually 20-40% longer. */
export function distanceKm(a, b) {
  const R = 6371
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export const formatKm = (km) => (km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`)

/** Google Maps directions to a place. Adds the farmhouse as origin when its pin is known. */
export function directionsUrl(place, origin) {
  const q = new URLSearchParams({ api: '1', destination: `${place.lat},${place.lng}` })
  if (origin?.exact) q.set('origin', `${origin.lat},${origin.lng}`)
  return `https://www.google.com/maps/dir/?${q}`
}

/** Google Maps search for a place by name (shows the place card with photos and hours). */
export function mapsSearchUrl(place) {
  const q = new URLSearchParams({ api: '1', query: [place.name, place.area].filter(Boolean).join(', ') })
  return `https://www.google.com/maps/search/?${q}`
}
