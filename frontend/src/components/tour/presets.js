/*
  Data shared by the tour page and the 3D scene. This file must stay free of
  three.js imports: the page shell imports it, and three.js should only arrive
  with the lazily loaded scene chunk.

  Scene units are roughly metres. The house faces +z, towards the main gate.
*/

/** Lighting presets. `sky` is the scene background, also used behind the canvas while it loads. */
export const LIGHTING_OPTIONS = [
  { value: 'day', label: 'Day', sky: '#e6e9df' },
  { value: 'sunset', label: 'Sunset', sky: '#efd2b6' },
  { value: 'night', label: 'Night', sky: '#121b26' },
]

export const SKY = Object.fromEntries(LIGHTING_OPTIONS.map((o) => [o.value, o.sky]))

/**
 * Camera viewpoints: where the camera sits and what it looks at.
 * Every position respects the orbit limits in TourScene (polar angle and distance),
 * so arriving at a preset never makes the controls snap.
 */
export const VIEWS = {
  overview: { name: 'Overview', target: [1.5, 1.2, 4], position: [-20.5, 13, 27.5] },
  gate: { name: 'Gate view', target: [0, 1.9, 9], position: [0, 4.1, 28.5] },
  aerial: { name: 'Aerial view', target: [0, 0, 3.2], position: [2.5, 53, 19] },
  side: { name: 'Side view', target: [0, 1.5, 2.5], position: [30.5, 9.5, 8.5] },
  entrance: { name: 'Entrance view', target: [0, 1.9, 1.6], position: [5.4, 3.7, 13.2] },
}

/** Camera presets offered as buttons in the toolbar. */
export const VIEW_BUTTONS = [
  { value: 'gate', label: 'Gate view' },
  { value: 'aerial', label: 'Aerial' },
  { value: 'side', label: 'Side' },
]

/** In-scene labels. Selecting one flies the camera to its view. */
export const HOTSPOTS = [
  { id: 'gate', label: 'Main gate', position: [0, 2.6, 17.3], view: 'gate' },
  { id: 'entrance', label: 'Entrance', position: [0, 2.5, 4.3], view: 'entrance' },
]

/**
 * Lens and distance for a canvas aspect ratio. Presets are framed for a wide
 * canvas; on narrow or portrait canvases the camera widens its lens a little
 * and steps back a little, so the whole plot stays in view on phones.
 */
export function frameFor(aspect) {
  const r = Math.max(1, 1.6 / Math.max(aspect || 1.6, 0.35))
  const round = (n) => Math.round(n * 1000) / 1000
  return { fov: round(Math.min(35 * r ** 0.45, 52)), distance: round(r ** 0.35) }
}
