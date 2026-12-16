/*
  The one place to set the location shown on the 3D map page (/map).

  Change the values below, or set them at build time in frontend/.env:
    VITE_LOCATION_NAME, VITE_LOCATION_ADDRESS, VITE_LOCATION_LAT, VITE_LOCATION_LNG
  and VITE_LOCATION_PLACEHOLDER=false once the pin is the real one.

  PLACEHOLDER: the pin below is a stand-in in Ahmedabad (SG Highway area), not the
  exact Aacent Infotech office. Replace lat/lng with the place's own pin from Google Maps
  (right-click the place, the first line of the menu is "lat, lng").
*/
const env = import.meta.env || {}

const num = (value, fallback) => {
  const n = Number.parseFloat(value)
  return Number.isFinite(n) ? n : fallback
}

export const LOCATION = {
  name: env.VITE_LOCATION_NAME || 'Aacent Infotech',
  address: env.VITE_LOCATION_ADDRESS || 'Ahmedabad, Gujarat',
  lat: num(env.VITE_LOCATION_LAT, 23.0258),
  lng: num(env.VITE_LOCATION_LNG, 72.5072),
  // true while the pin is a stand-in; the page then says so on the map.
  placeholder: (env.VITE_LOCATION_PLACEHOLDER ?? 'true') !== 'false',
}

/** Google Maps directions from the visitor (if known) to the location, by car. */
export function googleDirectionsUrl(destination, origin) {
  const q = new URLSearchParams({ api: '1' })
  if (origin) q.set('origin', `${origin.lat},${origin.lng}`)
  q.set('destination', `${destination.lat},${destination.lng}`)
  q.set('travelmode', 'driving')
  return `https://www.google.com/maps/dir/?${q}`
}
