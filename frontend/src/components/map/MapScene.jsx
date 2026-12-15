/*
  The 3D map itself: MapLibre GL with free OpenFreeMap vector tiles (no API key),
  an optional Esri satellite layer, and a simple 3D model of the farmhouse plot
  extruded at the sample location. Loaded in its own chunk by MapViewer.
*/
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'
const SATELLITE_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'

const M_PER_DEG_LAT = 111320

/** A rectangle `w` by `d` metres, centred `dx`, `dy` metres from the origin, as a GeoJSON ring. */
function rect([lng, lat], dx, dy, w, d) {
  const mLng = M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180)
  const x0 = lng + (dx - w / 2) / mLng
  const x1 = lng + (dx + w / 2) / mLng
  const y0 = lat + (dy - d / 2) / M_PER_DEG_LAT
  const y1 = lat + (dy + d / 2) / M_PER_DEG_LAT
  return [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]
}

function feature(coordinates, props) {
  return { type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates } }
}

/** The plot: lawn, compound wall (four thin strips), gate posts, house, verandah and a shaded sit-out. */
export function farmhouseGeoJSON(center) {
  const W = 70
  const D = 52
  const t = 0.6
  const wall = { kind: 'wall', height: 2.2, color: '#d9c7a8' }
  return {
    type: 'FeatureCollection',
    features: [
      feature(rect(center, 0, 0, W, D), { kind: 'lawn', height: 0.05, color: '#7f9c5a' }),
      feature(rect(center, 0, D / 2, W, t), wall),
      feature(rect(center, -W / 2, 0, t, D), wall),
      feature(rect(center, W / 2, 0, t, D), wall),
      feature(rect(center, -W / 4 - 3, -D / 2, W / 2 - 6, t), wall),
      feature(rect(center, W / 4 + 3, -D / 2, W / 2 - 6, t), wall),
      feature(rect(center, -3.4, -D / 2, 1, 1), { kind: 'gate', height: 3, color: '#98452e' }),
      feature(rect(center, 3.4, -D / 2, 1, 1), { kind: 'gate', height: 3, color: '#98452e' }),
      feature(rect(center, 0, -D / 2 + 9, 6, 18), { kind: 'drive', height: 0.08, color: '#c9b79a' }),
      feature(rect(center, 0, 8, 22, 13), { kind: 'house', height: 7.5, color: '#f1e6d2' }),
      feature(rect(center, 0, 8, 23.4, 14.4), { kind: 'roof', height: 8.3, base: 7.5, color: '#a64d34' }),
      feature(rect(center, 0, -0.5, 22, 4), { kind: 'verandah', height: 3.6, color: '#e6d3b3' }),
      feature(rect(center, 22, -10, 7, 7), { kind: 'gazebo', height: 3.2, color: '#c4805f' }),
      feature(rect(center, -22, -12, 9, 5), { kind: 'pool', height: 0.1, color: '#5aa5c8' }),
    ],
  }
}

function firstSymbolLayer(map) {
  return map.getStyle().layers.find((l) => l.type === 'symbol')?.id
}

function addLayers(map, center) {
  const beforeLabels = firstSymbolLayer(map)
  map.addSource('satellite', {
    type: 'raster',
    tiles: [SATELLITE_TILES],
    tileSize: 256,
    maxzoom: 19,
    attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
  })
  map.addLayer(
    { id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } },
    beforeLabels,
  )
  map.addSource('farmhouse', { type: 'geojson', data: farmhouseGeoJSON(center) })
  map.addLayer({
    id: 'farmhouse-3d',
    type: 'fill-extrusion',
    source: 'farmhouse',
    paint: {
      'fill-extrusion-color': ['get', 'color'],
      'fill-extrusion-height': ['get', 'height'],
      'fill-extrusion-base': ['coalesce', ['get', 'base'], 0],
      'fill-extrusion-opacity': 0.95,
      'fill-extrusion-vertical-gradient': true,
    },
  })
}

const MapScene = forwardRef(function MapScene({ center, reducedMotion, onReady, onFail, onUserMove }, ref) {
  const box = useRef(null)
  const mapRef = useRef(null)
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
      mapRef.current?.easeTo({ pitch: on ? 62 : 0, duration: 900 })
    },
    recenter() {
      mapRef.current?.flyTo({ center, zoom: 17.7, pitch: 62, bearing: -28, duration: reducedMotion ? 0 : 1800 })
    },
    zoomOut() {
      mapRef.current?.flyTo({ center, zoom: 11.5, pitch: 40, bearing: 0, duration: reducedMotion ? 0 : 2200 })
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
        zoom: reducedMotion ? 17.7 : 10.5,
        pitch: reducedMotion ? 62 : 0,
        bearing: reducedMotion ? -28 : 0,
        maxPitch: 75,
        attributionControl: { compact: true },
        cooperativeGestures: false,
      })
    } catch (e) {
      onFail?.(e)
      return undefined
    }
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')

    const marker = new maplibregl.Marker({ color: '#98452e' }).setLngLat(center).addTo(map)
    marker.getElement().setAttribute('aria-hidden', 'true')

    const timer = setTimeout(() => {
      if (!loaded) onFail?.(new Error('The map took too long to load.'))
    }, 20000)

    map.on('load', () => {
      loaded = true
      clearTimeout(timer)
      addLayers(map, center)
      onReady?.()
      if (!reducedMotion) {
        map.flyTo({ center, zoom: 17.7, pitch: 62, bearing: -28, duration: 4200, essential: true })
      }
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
