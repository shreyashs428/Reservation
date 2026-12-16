/*
  The 3D map itself: MapLibre GL with free OpenFreeMap vector tiles (no API key),
  Esri satellite imagery under the style's 3D buildings, a pin for the location,
  the visitor's own position and a route line between the two.
  Loaded in its own chunk by MapPage.
*/
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'
const SATELLITE_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'

export const VIEW = { zoom: 17.2, pitch: 62, bearing: -30 }
const EMPTY = { type: 'FeatureCollection', features: [] }

function lineFeature(coordinates) {
  return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } }] }
}

function firstSymbolLayer(map) {
  return map.getStyle().layers.find((l) => l.type === 'symbol')?.id
}

function buildingLayer(map) {
  return map.getStyle().layers.find((l) => l.type === 'fill-extrusion')?.id
}

function addLayers(map, satelliteOn) {
  // Satellite sits above the flat map but under the 3D buildings and the labels.
  const before = buildingLayer(map) || firstSymbolLayer(map)
  map.addSource('satellite', {
    type: 'raster',
    tiles: [SATELLITE_TILES],
    tileSize: 256,
    maxzoom: 19,
    attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
  })
  map.addLayer(
    { id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: satelliteOn ? 'visible' : 'none' } },
    before,
  )

  const extrusion = buildingLayer(map)
  if (extrusion) map.setPaintProperty(extrusion, 'fill-extrusion-opacity', 0.85)

  map.addSource('route', { type: 'geojson', data: EMPTY })
  const labels = firstSymbolLayer(map)
  map.addLayer(
    {
      id: 'route-casing',
      type: 'line',
      source: 'route',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 8, 'line-opacity': 0.9 },
    },
    labels,
  )
  map.addLayer(
    {
      id: 'route-line',
      type: 'line',
      source: 'route',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#2f6b3f', 'line-width': 4.5 },
    },
    labels,
  )
}

function userDot() {
  const el = document.createElement('div')
  el.className = 'user-dot'
  el.setAttribute('aria-hidden', 'true')
  return el
}

const MapScene = forwardRef(function MapScene(
  { center, label, satellite = true, reducedMotion, onReady, onFail, onUserMove },
  ref,
) {
  const box = useRef(null)
  const mapRef = useRef(null)
  const userMarker = useRef(null)
  const orbit = useRef({ on: false, raf: 0 })

  useImperativeHandle(ref, () => ({
    setSatellite(on) {
      const map = mapRef.current
      if (map?.getLayer('satellite')) map.setLayoutProperty('satellite', 'visibility', on ? 'visible' : 'none')
    },
    setOrbit(on) {
      const map = mapRef.current
      const o = orbit.current
      o.on = on
      cancelAnimationFrame(o.raf)
      if (!on || !map) return
      const step = () => {
        if (!o.on) return
        map.setBearing((map.getBearing() + 0.08) % 360)
        o.raf = requestAnimationFrame(step)
      }
      o.raf = requestAnimationFrame(step)
    },
    setPitch3D(on) {
      mapRef.current?.easeTo({ pitch: on ? VIEW.pitch : 0, duration: 900 })
    },
    recenter() {
      mapRef.current?.flyTo({ center, ...VIEW, duration: reducedMotion ? 0 : 1500 })
    },
    /** Shows (or clears, with null) the visitor's position. */
    setUser(pos) {
      const map = mapRef.current
      if (!map) return
      if (!pos) {
        userMarker.current?.remove()
        userMarker.current = null
        return
      }
      if (!userMarker.current) userMarker.current = new maplibregl.Marker({ element: userDot() })
      userMarker.current.setLngLat([pos.lng, pos.lat]).addTo(map)
    },
    /** Draws the route: a list of [lng, lat] points, or null to clear it. */
    setRoute(coordinates) {
      const src = mapRef.current?.getSource('route')
      src?.setData(coordinates?.length > 1 ? lineFeature(coordinates) : EMPTY)
    },
    /** Frames the location and the visitor together. */
    fitBoth(pos) {
      const map = mapRef.current
      if (!map || !pos) return
      const bounds = new maplibregl.LngLatBounds(center, center).extend([pos.lng, pos.lat])
      const w = map.getContainer().clientWidth
      const pad = Math.max(40, Math.min(110, w / 6))
      map.fitBounds(bounds, {
        padding: { top: pad + 40, bottom: pad + 60, left: pad, right: pad },
        pitch: 45,
        bearing: 0,
        maxZoom: 16,
        duration: reducedMotion ? 0 : 1600,
      })
    },
    resize() {
      mapRef.current?.resize()
    },
  }))

  useEffect(() => {
    let loaded = false
    let map
    try {
      map = new maplibregl.Map({
        container: box.current,
        style: STYLE_URL,
        center,
        zoom: reducedMotion ? VIEW.zoom : VIEW.zoom - 1.5,
        pitch: reducedMotion ? VIEW.pitch : 30,
        bearing: reducedMotion ? VIEW.bearing : 0,
        maxPitch: 75,
        attributionControl: { compact: true },
      })
    } catch (e) {
      onFail?.(e)
      return undefined
    }
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')

    const popup = new maplibregl.Popup({ offset: 30, closeButton: false }).setText(label || '')
    const marker = new maplibregl.Marker({ color: '#98452e' }).setLngLat(center).setPopup(popup).addTo(map)
    marker.getElement().setAttribute('aria-label', label || 'Location')

    const timer = setTimeout(() => {
      if (!loaded) onFail?.(new Error('The map took too long to load.'))
    }, 20000)

    map.on('load', () => {
      loaded = true
      clearTimeout(timer)
      addLayers(map, satellite)
      // MapLibre opens the compact attribution at first; keep it folded so it doesn't cover the toolbar.
      // It can open again when the imagery credit arrives, so fold it until the map first settles.
      const fold = () => {
        const attrib = box.current?.querySelector('.maplibregl-ctrl-attrib')
        if (attrib?.classList.contains('maplibregl-compact')) {
          attrib.classList.remove('maplibregl-compact-show')
          attrib.removeAttribute('open')
        }
      }
      fold()
      map.on('sourcedata', fold)
      map.once('idle', () => {
        fold()
        map.off('sourcedata', fold)
      })
      onReady?.()
      if (!reducedMotion) map.easeTo({ center, ...VIEW, duration: 2200, essential: true })
    })
    map.on('error', (e) => {
      // A failed tile is routine; only a style that never loads is fatal (handled by the timer).
      if (!loaded && /style/i.test(String(e?.error?.message || ''))) onFail?.(e.error)
    })
    const stopOrbit = () => onUserMove?.()
    map.on('dragstart', stopOrbit)
    map.on('rotatestart', (e) => e.originalEvent && stopOrbit())
    map.on('pitchstart', (e) => e.originalEvent && stopOrbit())
    map.on('wheel', stopOrbit)

    const o = orbit.current
    return () => {
      clearTimeout(timer)
      o.on = false
      cancelAnimationFrame(o.raf)
      map.remove()
      mapRef.current = null
      userMarker.current = null
    }
    // The map is created once; the centre never changes while the page is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // MapLibre's own CSS makes its container position: relative, so the container fills a positioned wrapper.
  return (
    <div className="absolute inset-0">
      <div ref={box} style={{ width: '100%', height: '100%' }} />
    </div>
  )
})

export default MapScene
