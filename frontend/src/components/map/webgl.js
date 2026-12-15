/*
  WebGL support check, so the 3D map page can decide whether to
  download the map chunk at all. MapLibre GL 5 renders with WebGL 2.
*/

let cached = null

/** True when this browser can create a WebGL 2 context. */
export function supportsWebGL2() {
  if (cached !== null) return cached
  if (typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2')
    cached = !!gl
    // Release the probe context straight away; browsers cap live contexts.
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    cached = false
  }
  return cached
}

/** True when an error came from the renderer rather than from loading code. */
export function isWebGLError(error) {
  const text = `${error?.name || ''} ${error?.message || ''}`
  return /webgl|context/i.test(text) && !/dynamically imported module|failed to fetch|loading chunk|importing a module/i.test(text)
}
