/*
  Materials for the farmhouse model, drawn from the site palette: sand and
  stone for walls, forest green for doors, gate and window frames, terracotta
  for the verandah floor and roof coping, marigold for lamp glow at night.
  Part of the lazily loaded 3D chunk.
*/
import { BoxGeometry, MeshStandardMaterial } from 'three'

export const PALETTE = {
  plaster: '#f3ede1', // house walls
  plasterShade: '#e6ddcb', // roof slab, sunshades
  boundary: '#eee5d2', // compound wall
  coping: '#d5c9ad', // wall coping and pier caps
  stone: '#c9bc9d', // plinth, sills, steps
  stoneLight: '#ddd3bc', // door surround, path
  terracotta: '#b5673f', // roof coping
  tiles: '#c4825a', // verandah floor
  forest: '#2a5a3e', // door leaves, window frames
  forestDark: '#1f4430', // gate, door panels
  glass: '#33403b', // window panes by day
  metal: '#2e2a24', // lamp frames
  brass: '#c39a4c', // door handles
  lampGlass: '#f2e9d5', // lantern glass by day
  earth: '#d0b68b', // ground inside the plot
  field: '#e0d4b8', // ground outside the plot
  lane: '#d3c4a4', // track in front of the gate
}

/** One shared unit cube; blocks are made by scaling it. */
export const UNIT_BOX = new BoxGeometry(1, 1, 1)

/** Fresh material set for one mounted scene. Call dispose() on unmount. */
export function createMaterials() {
  const matte = (color, extra = {}) => new MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, ...extra })
  const m = {
    plaster: matte(PALETTE.plaster),
    plasterShade: matte(PALETTE.plasterShade),
    boundary: matte(PALETTE.boundary),
    coping: matte(PALETTE.coping),
    stone: matte(PALETTE.stone),
    stoneLight: matte(PALETTE.stoneLight),
    terracotta: matte(PALETTE.terracotta),
    tiles: matte(PALETTE.tiles, { roughness: 0.8 }),
    forest: matte(PALETTE.forest, { roughness: 0.7 }),
    forestDark: matte(PALETTE.forestDark, { roughness: 0.6, metalness: 0.2 }),
    metal: matte(PALETTE.metal, { roughness: 0.55, metalness: 0.3 }),
    brass: matte(PALETTE.brass, { roughness: 0.4, metalness: 0.6 }),
    earth: matte(PALETTE.earth, { roughness: 1 }),
    field: matte(PALETTE.field, { roughness: 1 }),
    lane: matte(PALETTE.lane, { roughness: 1 }),
    // Glow is animated by the lighting presets (emissiveIntensity 0 by day).
    glass: matte(PALETTE.glass, { roughness: 0.3, emissive: '#ffb04f', emissiveIntensity: 0 }),
    lamp: matte(PALETTE.lampGlass, { roughness: 0.5, emissive: '#ffbd5e', emissiveIntensity: 0 }),
  }
  m.dispose = () => Object.values(m).forEach((mat) => typeof mat === 'object' && mat.dispose?.())
  return m
}
