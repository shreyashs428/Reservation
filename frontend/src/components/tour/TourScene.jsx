/*
  The 3D canvas for the tour page. Loaded lazily (with three.js and the
  react-three libraries) so the page shell renders first and the main bundle
  stays small.

  Props
  - lighting: 'day' | 'sunset' | 'night'
  - view: { key, nonce, instant? }, a new nonce moves the camera to VIEWS[key]
  - autoRotate: boolean
  - reducedMotion: boolean, jumps the camera instead of flying it
  - onReady(): first frame rendered
  - onInteract(): the user started dragging, zooming or panning
  - onSelectView(key): a hotspot was chosen
  - onContextLost(): the WebGL context was lost
  - labels: optional translated text { [hotspot id]: label, moveHere(name), canvas }
*/
import { Html, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Spherical, Vector3 } from 'three'
import Farmhouse from './Farmhouse'
import { createMaterials } from './materials'
import { HOTSPOTS, SKY, VIEWS, frameFor } from './presets'

/* Light settings for each preset. Sun positions are relative to the plot centre. */
const LIGHTS = {
  day: {
    hemi: ['#f4f1ea', '#a88d64', 1.15],
    sun: { color: '#fff3dc', intensity: 3.1, position: [-16, 24, 20] },
    windows: 0,
    lamps: 0,
    lampLight: 0,
    fog: [110, 300],
  },
  sunset: {
    hemi: ['#f2d8c2', '#7d6248', 1.1],
    sun: { color: '#ffbd88', intensity: 2.3, position: [-30, 8.5, 10] },
    windows: 0.35,
    lamps: 0.9,
    lampLight: 0,
    fog: [110, 300],
  },
  night: {
    hemi: ['#3a4c6b', '#1c1a17', 0.55],
    sun: { color: '#a9bfe2', intensity: 0.45, position: [18, 28, 10] },
    windows: 1.6,
    lamps: 3,
    lampLight: 7,
    fog: [90, 260],
  },
}

const LAMP_POINTS = [
  [-2.2, 2.75, 17.25],
  [2.2, 2.75, 17.25],
]

function Lighting({ preset, materials }) {
  const L = LIGHTS[preset] || LIGHTS.day
  const invalidate = useThree((s) => s.invalidate)
  const sky = SKY[preset] || SKY.day

  useEffect(() => {
    materials.glass.emissiveIntensity = L.windows
    materials.lamp.emissiveIntensity = L.lamps
    invalidate()
  }, [L, materials, invalidate])

  return (
    <>
      <color attach="background" args={[sky]} />
      <fog attach="fog" args={[sky, ...L.fog]} />
      <hemisphereLight args={L.hemi} />
      <directionalLight
        color={L.sun.color}
        intensity={L.sun.intensity}
        position={L.sun.position}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-camera-near={1}
        shadow-camera-far={90}
      />
      {/* Warm light from the gate lamps and the verandah at night */}
      {LAMP_POINTS.map((p) => (
        <pointLight key={p[0]} position={p} color="#ffb45a" intensity={L.lampLight} distance={9} decay={1.6} />
      ))}
      <pointLight position={[0, 2.9, 3.4]} color="#ffb45a" intensity={L.lampLight * 1.2} distance={9} decay={1.6} />
    </>
  )
}

/* ---------- Camera: presets, framing for the canvas shape, limits ---------- */
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const MAX_DISTANCE = 60
const MIN_DISTANCE = 6
const TARGET_LIMIT = { x: 22, y: [0, 5], z: [-18, 26] }

function viewPose(key, aspect) {
  const v = VIEWS[key] || VIEWS.overview
  const { distance } = frameFor(aspect)
  const target = new Vector3(...v.target)
  const position = new Vector3(...v.position).sub(target).multiplyScalar(distance).add(target)
  return { target, position }
}

function CameraRig({ view, autoRotate, reducedMotion, onInteract }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const controls = useRef(null)
  const flight = useRef(null)
  const aspect = size.width / Math.max(size.height, 1)
  const frame = frameFor(aspect)

  // Lens follows the canvas shape (wider lens on tall, narrow canvases).
  useEffect(() => {
    camera.fov = frame.fov
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, frame.fov, invalidate])

  // Move to the requested view.
  useEffect(() => {
    const c = controls.current
    if (!c) return
    const to = viewPose(view.key, aspect)
    if (view.instant || reducedMotion) {
      flight.current = null
      camera.position.copy(to.position)
      c.target.copy(to.target)
      c.update()
      invalidate()
      return
    }
    // Fly along a sphere around the moving target, so the camera never cuts through the house.
    const fromOffset = new Spherical().setFromVector3(camera.position.clone().sub(c.target))
    const toOffset = new Spherical().setFromVector3(to.position.clone().sub(to.target))
    let dTheta = toOffset.theta - fromOffset.theta
    if (dTheta > Math.PI) dTheta -= 2 * Math.PI
    if (dTheta < -Math.PI) dTheta += 2 * Math.PI
    flight.current = { t: 0, fromTarget: c.target.clone(), toTarget: to.target, fromOffset, toOffset, dTheta }
    invalidate()
    // aspect is read once per request on purpose; resizing does not restart a flight.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.nonce, camera, invalidate, reducedMotion])

  const scratch = useMemo(() => ({ s: new Spherical(), v: new Vector3() }), [])

  useFrame((_, dt) => {
    const f = flight.current
    const c = controls.current
    if (!f || !c) return
    f.t = Math.min(1, f.t + Math.min(dt, 0.1) / 1.2)
    const e = ease(f.t)
    c.target.lerpVectors(f.fromTarget, f.toTarget, e)
    scratch.s.set(
      f.fromOffset.radius + (f.toOffset.radius - f.fromOffset.radius) * e,
      f.fromOffset.phi + (f.toOffset.phi - f.fromOffset.phi) * e,
      f.fromOffset.theta + f.dTheta * e,
    )
    camera.position.copy(c.target).add(scratch.v.setFromSpherical(scratch.s))
    c.update()
    if (f.t >= 1) flight.current = null
    else invalidate()
  })

  // Keep the orbit point near the plot and above ground, whatever the user pans to.
  useEffect(() => {
    const c = controls.current
    if (!c) return
    const onChange = () => {
      const t = c.target
      const x = Math.min(TARGET_LIMIT.x, Math.max(-TARGET_LIMIT.x, t.x))
      const y = Math.min(TARGET_LIMIT.y[1], Math.max(TARGET_LIMIT.y[0], t.y))
      const z = Math.min(TARGET_LIMIT.z[1], Math.max(TARGET_LIMIT.z[0], t.z))
      if (x !== t.x || y !== t.y || z !== t.z) {
        const dx = x - t.x
        const dy = y - t.y
        const dz = z - t.z
        t.set(x, y, z)
        camera.position.x += dx
        camera.position.y += dy
        camera.position.z += dz
      }
      if (camera.position.y < 0.6) camera.position.y = 0.6
    }
    const onStart = () => {
      flight.current = null
      onInteract?.()
    }
    c.addEventListener('change', onChange)
    c.addEventListener('start', onStart)
    return () => {
      c.removeEventListener('change', onChange)
      c.removeEventListener('start', onStart)
    }
  }, [camera, onInteract])

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.6}
      zoomSpeed={0.8}
      panSpeed={0.6}
      minDistance={MIN_DISTANCE}
      maxDistance={MAX_DISTANCE * frame.distance}
      minPolarAngle={0.12}
      maxPolarAngle={1.48}
      autoRotate={autoRotate}
      autoRotateSpeed={0.55}
    />
  )
}

/* ---------- Hotspots ---------- */
function Hotspots({ onSelect, dark, labels }) {
  return HOTSPOTS.map((h) => {
    const label = labels?.[h.id] || h.label
    return (
      <Html key={h.id} position={h.position} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <button
          type="button"
          onClick={() => onSelect?.(h.view)}
          aria-label={labels?.moveHere ? labels.moveHere(label) : `${label}: move the camera here`}
          className={
            'pointer-events-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium shadow-sm ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ' +
            (dark
              ? 'bg-sand-900/85 text-white ring-white/15 hover:bg-sand-900 focus-visible:outline-marigold-300'
              : 'bg-surface/95 text-ink ring-line-strong hover:bg-surface focus-visible:outline-forest-500')
          }
        >
          <span aria-hidden className={'h-1.5 w-1.5 rounded-full ' + (dark ? 'bg-marigold-300' : 'bg-forest-500')} />
          {label}
        </button>
      </Html>
    )
  })
}

/** Keeps the canvas's accessible name in the guest's language. */
function CanvasLabel({ label }) {
  const gl = useThree((s) => s.gl)
  useEffect(() => {
    if (label) gl.domElement.setAttribute('aria-label', label)
  }, [gl, label])
  return null
}

function FirstFrame({ onReady }) {
  const done = useRef(false)
  useFrame(() => {
    if (done.current) return
    done.current = true
    // Report after this frame has been drawn.
    requestAnimationFrame(() => onReady?.())
  })
  return null
}

export default function TourScene({
  lighting = 'day',
  view,
  autoRotate,
  reducedMotion,
  onReady,
  onInteract,
  onSelectView,
  onContextLost,
  labels,
}) {
  const materials = useMemo(() => createMaterials(), [])
  useEffect(() => () => materials.dispose(), [materials])

  const initial = useMemo(() => viewPose('overview', 1.6), [])

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      frameloop={autoRotate ? 'always' : 'demand'}
      gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }}
      camera={{ fov: 35, near: 0.5, far: 700, position: initial.position.toArray() }}
      onCreated={({ gl }) => {
        gl.domElement.setAttribute('role', 'img')
        gl.domElement.setAttribute('aria-label', 'Illustrative 3D model of the farmhouse, its compound wall and main gate')
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault()
          onContextLost?.()
        })
      }}
    >
      <Lighting preset={lighting} materials={materials} />
      <Farmhouse m={materials} />
      <Hotspots onSelect={onSelectView} dark={lighting === 'night'} labels={labels} />
      <CanvasLabel label={labels?.canvas} />
      <CameraRig view={view} autoRotate={autoRotate} reducedMotion={reducedMotion} onInteract={onInteract} />
      <FirstFrame onReady={onReady} />
    </Canvas>
  )
}
