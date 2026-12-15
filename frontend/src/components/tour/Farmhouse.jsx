/*
  Stylised low-poly model of the plot: one single-storey house with a flat
  roof terrace and parapet, a shaded verandah with pillars, a compound wall
  around a plain rectangular plot, the main gate with a lamp on each pillar,
  and a paved path from the gate to the door.

  Illustrative only. Nothing else is modelled on purpose (no garden, trees,
  pool, furniture or people): the plot is plain earth.

  Units are roughly metres; the house faces +z, towards the gate.
  Every block reuses one unit cube, scaled, so the scene stays very light.
*/
import { UNIT_BOX } from './materials'

/* Plot and house dimensions shared with presets.js (views and hotspots). */
export const PLOT = { x0: -14, x1: 14, z0: -12, z1: 17 }
const WALL_H = 1.8
const WALL_T = 0.25
const GATE_PIER_X = 2.2 // centre of each gate pillar
const GATE_PIER_W = 0.6
const GATE_OPEN = GATE_PIER_X - GATE_PIER_W / 2 // half width of the gate opening

const PLINTH = 0.45
const HOUSE = { x0: -6.5, x1: 6.5, z0: -6, z1: 1.6, top: PLINTH + 3.2 }
const VERANDAH = { z1: 4.6, roof: 3.2 }

/** Axis-aligned block from min/max corners. */
function Box({ from, to, material, shadow = true, rotation }) {
  const size = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  const pos = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]
  return (
    <mesh
      geometry={UNIT_BOX}
      material={material}
      position={pos}
      scale={size}
      rotation={rotation}
      castShadow={shadow}
      receiveShadow
    />
  )
}

/** Block from centre and size. */
function Block({ at, size, material, shadow = true }) {
  return <mesh geometry={UNIT_BOX} material={material} position={at} scale={size} castShadow={shadow} receiveShadow />
}

/* ---------- Ground ---------- */
function Ground({ m }) {
  const { x0, x1, z0, z1 } = PLOT
  return (
    <group>
      {/* Open land around the plot */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 2]} material={m.field} receiveShadow>
        <circleGeometry args={[320, 64]} />
      </mesh>
      {/* Earth inside the compound */}
      <mesh rotation-x={-Math.PI / 2} position={[(x0 + x1) / 2, 0, (z0 + z1) / 2]} material={m.earth} receiveShadow>
        <planeGeometry args={[x1 - x0, z1 - z0]} />
      </mesh>
      {/* Track running past the gate */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, z1 + 3.2]} material={m.lane} receiveShadow>
        <planeGeometry args={[44, 4.2]} />
      </mesh>
    </group>
  )
}

/* ---------- Compound wall ---------- */
function WallRun({ from, to, m }) {
  // A straight run along x or z, with a coping strip on top.
  const alongX = from[1] === to[1]
  const t = WALL_T / 2
  const a = alongX ? [Math.min(from[0], to[0]), 0, from[1] - t] : [from[0] - t, 0, Math.min(from[1], to[1])]
  const b = alongX ? [Math.max(from[0], to[0]), WALL_H, from[1] + t] : [from[0] + t, WALL_H, Math.max(from[1], to[1])]
  return (
    <group>
      <Box from={a} to={b} material={m.boundary} />
      <Box from={[a[0] - 0.04, WALL_H, a[2] - 0.04]} to={[b[0] + 0.04, WALL_H + 0.08, b[2] + 0.04]} material={m.coping} />
    </group>
  )
}

function Pier({ x, z, m, h = WALL_H + 0.25, w = 0.42 }) {
  return (
    <group>
      <Block at={[x, h / 2, z]} size={[w, h, w]} material={m.boundary} />
      <Block at={[x, h + 0.05, z]} size={[w + 0.1, 0.1, w + 0.1]} material={m.coping} />
    </group>
  )
}

function CompoundWall({ m }) {
  const { x0, x1, z0, z1 } = PLOT
  const gateEdge = GATE_PIER_X + GATE_PIER_W / 2
  const piers = []
  // Corner piers, then evenly spaced piers along each run.
  const along = (a, b, n) => Array.from({ length: n - 1 }, (_, i) => a + ((b - a) * (i + 1)) / n)
  ;[
    [x0, z0],
    [x1, z0],
    [x0, z1],
    [x1, z1],
  ].forEach(([x, z]) => piers.push([x, z]))
  along(x0, x1, 5).forEach((x) => piers.push([x, z0]))
  along(z0, z1, 5).forEach((z) => piers.push([x0, z], [x1, z]))
  along(x0, -gateEdge, 2).forEach((x) => piers.push([x, z1]))
  along(gateEdge, x1, 2).forEach((x) => piers.push([x, z1]))
  return (
    <group>
      <WallRun from={[x0, z0]} to={[x1, z0]} m={m} />
      <WallRun from={[x0, z0]} to={[x0, z1]} m={m} />
      <WallRun from={[x1, z0]} to={[x1, z1]} m={m} />
      <WallRun from={[x0, z1]} to={[-gateEdge, z1]} m={m} />
      <WallRun from={[gateEdge, z1]} to={[x1, z1]} m={m} />
      {piers.map(([x, z]) => (
        <Pier key={`${x}:${z}`} x={x} z={z} m={m} />
      ))}
    </group>
  )
}

/* ---------- Main gate ---------- */
function GateLamp({ x, z, y, m }) {
  return (
    <group position={[x, y, z]}>
      <Block at={[0, 0.04, 0]} size={[0.28, 0.08, 0.28]} material={m.metal} />
      <Block at={[0, 0.26, 0]} size={[0.24, 0.36, 0.24]} material={m.lamp} shadow={false} />
      {/* Frame posts at the lantern corners */}
      {[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([sx, sz]) => (
        <Block key={`${sx}${sz}`} at={[sx * 0.125, 0.26, sz * 0.125]} size={[0.03, 0.38, 0.03]} material={m.metal} />
      ))}
      <Block at={[0, 0.47, 0]} size={[0.34, 0.06, 0.34]} material={m.metal} />
      <Block at={[0, 0.54, 0]} size={[0.16, 0.08, 0.16]} material={m.metal} />
    </group>
  )
}

function GateLeaf({ side, m }) {
  // One leaf hinged at its pillar; `side` is -1 (left) or 1 (right).
  const width = GATE_OPEN - 0.03
  const h0 = 0.12
  const h1 = 1.75
  const bars = 7
  const sx = (v) => side * v // mirror helper, measured from the centre line
  const xs = Array.from({ length: bars }, (_, i) => 0.03 + ((width - 0.06) * (i + 0.5)) / bars)
  return (
    <group>
      {/* Frame */}
      <Box from={[Math.min(sx(0.02), sx(width)), h0, -0.04]} to={[Math.max(sx(0.02), sx(width)), h0 + 0.08, 0.04]} material={m.forestDark} />
      <Box from={[Math.min(sx(0.02), sx(width)), h1 - 0.08, -0.04]} to={[Math.max(sx(0.02), sx(width)), h1, 0.04]} material={m.forestDark} />
      <Box from={[Math.min(sx(0.02), sx(width)), 0.86, -0.03]} to={[Math.max(sx(0.02), sx(width)), 0.94, 0.03]} material={m.forestDark} />
      <Block at={[sx(0.06), (h0 + h1) / 2, 0]} size={[0.08, h1 - h0, 0.08]} material={m.forestDark} />
      <Block at={[sx(width - 0.04), (h0 + h1) / 2, 0]} size={[0.08, h1 - h0, 0.08]} material={m.forestDark} />
      {/* Vertical bars */}
      {xs.map((x) => (
        <Block key={x} at={[sx(x), (h0 + h1) / 2, 0]} size={[0.035, h1 - h0, 0.035]} material={m.forestDark} />
      ))}
    </group>
  )
}

function MainGate({ m }) {
  const z = PLOT.z1
  const pierH = 2.35
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Block at={[s * GATE_PIER_X, pierH / 2, z]} size={[GATE_PIER_W, pierH, GATE_PIER_W]} material={m.boundary} />
          <Block at={[s * GATE_PIER_X, 0.2, z]} size={[GATE_PIER_W + 0.08, 0.4, GATE_PIER_W + 0.08]} material={m.stone} />
          <Block at={[s * GATE_PIER_X, pierH + 0.06, z]} size={[GATE_PIER_W + 0.14, 0.12, GATE_PIER_W + 0.14]} material={m.coping} />
          <GateLamp x={s * GATE_PIER_X} z={z} y={pierH + 0.12} m={m} />
          {/* Leaves are hinged at the inner face of each pillar */}
          <group position={[s * GATE_OPEN, 0, z]}>
            <GateLeaf side={-s} m={m} />
          </group>
        </group>
      ))}
    </group>
  )
}

/* ---------- Path from the gate to the door ---------- */
function Path({ m }) {
  const start = VERANDAH.z1 + 1.05 // just beyond the steps
  const end = PLOT.z1 - 0.2
  const step = 0.9
  const slabs = []
  for (let z = start; z + step <= end + 0.01; z += step) slabs.push(z)
  return (
    <group>
      {slabs.map((z) => (
        <Box key={z} from={[-0.85, 0, z + 0.04]} to={[0.85, 0.04, z + step - 0.04]} material={m.stoneLight} shadow={false} />
      ))}
      {/* Edging */}
      <Box from={[-0.98, 0, start]} to={[-0.88, 0.06, end]} material={m.stone} shadow={false} />
      <Box from={[0.88, 0, start]} to={[0.98, 0.06, end]} material={m.stone} shadow={false} />
    </group>
  )
}

/* ---------- House ---------- */
function Window({ at, rotation = 0, m, w = 1.4, h = 1.3 }) {
  // A framed window with a centre mullion and a sunshade (chajja) above.
  return (
    <group position={at} rotation-y={rotation}>
      <Block at={[0, 0, 0.03]} size={[w + 0.16, h + 0.16, 0.08]} material={m.forest} />
      <Block at={[0, 0, 0.06]} size={[w - 0.04, h - 0.04, 0.04]} material={m.glass} shadow={false} />
      <Block at={[0, 0, 0.09]} size={[0.06, h, 0.04]} material={m.forest} />
      <Block at={[0, h * 0.12, 0.09]} size={[w, 0.05, 0.04]} material={m.forest} />
      <Block at={[0, -h / 2 - 0.12, 0.08]} size={[w + 0.3, 0.08, 0.18]} material={m.stone} />
      <Block at={[0, h / 2 + 0.28, 0.26]} size={[w + 0.5, 0.07, 0.5]} material={m.plasterShade} />
    </group>
  )
}

function Door({ m }) {
  const z = HOUSE.z1
  const y0 = PLINTH + 0.02
  return (
    <group>
      <Box from={[-0.85, y0, z]} to={[0.85, y0 + 2.55, z + 0.08]} material={m.stoneLight} />
      <Box from={[-0.62, y0, z + 0.04]} to={[-0.015, y0 + 2.3, z + 0.12]} material={m.forestDark} />
      <Box from={[0.015, y0, z + 0.04]} to={[0.62, y0 + 2.3, z + 0.12]} material={m.forestDark} />
      {/* Raised panels */}
      {[-1, 1].map((s) =>
        [0.65, 1.65].map((py) => (
          <Block key={`${s}${py}`} at={[s * 0.31, y0 + py, z + 0.135]} size={[0.4, 0.75, 0.03]} material={m.forest} />
        )),
      )}
      <Block at={[-0.09, y0 + 1.1, z + 0.17]} size={[0.04, 0.22, 0.05]} material={m.brass} />
      <Block at={[0.09, y0 + 1.1, z + 0.17]} size={[0.04, 0.22, 0.05]} material={m.brass} />
    </group>
  )
}

function Pillar({ x, z, m }) {
  const y0 = PLINTH + 0.02
  const y1 = VERANDAH.roof
  return (
    <group>
      <Block at={[x, y0 + 0.15, z]} size={[0.46, 0.3, 0.46]} material={m.stone} />
      <Block at={[x, (y0 + y1) / 2, z]} size={[0.3, y1 - y0, 0.3]} material={m.plaster} />
      <Block at={[x, y1 - 0.1, z]} size={[0.42, 0.2, 0.42]} material={m.plasterShade} />
    </group>
  )
}

function House({ m }) {
  const { x0, x1, z0, z1, top } = HOUSE
  const vz = VERANDAH.z1
  const vr = VERANDAH.roof
  const parapetH = 0.8
  const pT = 0.16
  const roofTop = top + 0.2
  const sideWindowsZ = [-4, -0.9]
  return (
    <group>
      {/* Plinth under house and verandah, and the entrance steps */}
      <Box from={[x0 - 0.3, 0, z0 - 0.3]} to={[x1 + 0.3, PLINTH, vz + 0.2]} material={m.stone} />
      <Box from={[-1.4, 0, vz + 0.2]} to={[1.4, PLINTH * 0.66, vz + 0.55]} material={m.stone} />
      <Box from={[-1.4, 0, vz + 0.55]} to={[1.4, PLINTH * 0.33, vz + 0.9]} material={m.stone} />

      {/* Walls */}
      <Box from={[x0, PLINTH, z0]} to={[x1, top, z1]} material={m.plaster} />

      {/* Flat roof slab, parapet and terracotta coping */}
      <Box from={[x0 - 0.2, top, z0 - 0.2]} to={[x1 + 0.2, roofTop, z1 + 0.2]} material={m.plasterShade} />
      <Box from={[x0 - 0.2, roofTop, z0 - 0.2]} to={[x1 + 0.2, roofTop + parapetH, z0 - 0.2 + pT]} material={m.plaster} />
      <Box from={[x0 - 0.2, roofTop, z1 + 0.2 - pT]} to={[x1 + 0.2, roofTop + parapetH, z1 + 0.2]} material={m.plaster} />
      <Box from={[x0 - 0.2, roofTop, z0 - 0.2]} to={[x0 - 0.2 + pT, roofTop + parapetH, z1 + 0.2]} material={m.plaster} />
      <Box from={[x1 + 0.2 - pT, roofTop, z0 - 0.2]} to={[x1 + 0.2, roofTop + parapetH, z1 + 0.2]} material={m.plaster} />
      <Box from={[x0 - 0.26, roofTop + parapetH, z0 - 0.26]} to={[x1 + 0.26, roofTop + parapetH + 0.07, z0 - 0.26 + pT + 0.12]} material={m.terracotta} />
      <Box from={[x0 - 0.26, roofTop + parapetH, z1 + 0.14 - pT]} to={[x1 + 0.26, roofTop + parapetH + 0.07, z1 + 0.26]} material={m.terracotta} />
      <Box from={[x0 - 0.26, roofTop + parapetH, z0 - 0.26]} to={[x0 - 0.14 + pT, roofTop + parapetH + 0.07, z1 + 0.26]} material={m.terracotta} />
      <Box from={[x1 + 0.14 - pT, roofTop + parapetH, z0 - 0.26]} to={[x1 + 0.26, roofTop + parapetH + 0.07, z1 + 0.26]} material={m.terracotta} />
      {/* Band at slab level */}
      <Box from={[x0 - 0.24, top - 0.06, z0 - 0.24]} to={[x1 + 0.24, top + 0.04, z1 + 0.24]} material={m.coping} />

      {/* Verandah: tiled floor, slab roof with fascia, pillars */}
      <Box from={[x0 + 0.1, PLINTH, z1]} to={[x1 - 0.1, PLINTH + 0.02, vz]} material={m.tiles} shadow={false} />
      <Box from={[x0 - 0.1, vr, z1]} to={[x1 + 0.1, vr + 0.18, vz + 0.3]} material={m.plasterShade} />
      <Box from={[x0 - 0.14, vr + 0.18, vz + 0.12]} to={[x1 + 0.14, vr + 0.3, vz + 0.34]} material={m.terracotta} />
      {[-5.9, -2.1, 2.1, 5.9].map((x) => (
        <Pillar key={x} x={x} z={vz - 0.2} m={m} />
      ))}

      <Door m={m} />

      {/* Front windows, either side of the door */}
      <Window at={[-3.9, PLINTH + 1.55, z1]} m={m} />
      <Window at={[3.9, PLINTH + 1.55, z1]} m={m} />
      {/* Side windows */}
      {sideWindowsZ.map((z) => (
        <group key={z}>
          <Window at={[x1, PLINTH + 1.55, z]} rotation={Math.PI / 2} m={m} w={1.2} />
          <Window at={[x0, PLINTH + 1.55, z]} rotation={-Math.PI / 2} m={m} w={1.2} />
        </group>
      ))}
      {/* Back windows */}
      {[-3.4, 3.4].map((x) => (
        <Window key={x} at={[x, PLINTH + 1.55, z0]} rotation={Math.PI} m={m} w={1.2} />
      ))}
    </group>
  )
}

export default function Farmhouse({ m }) {
  return (
    <group dispose={null}>
      <Ground m={m} />
      <CompoundWall m={m} />
      <MainGate m={m} />
      <Path m={m} />
      <House m={m} />
    </group>
  )
}
