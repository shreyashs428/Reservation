import { useCallback, useEffect, useState } from 'react'

const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement || null

const nativeSupported = () =>
  typeof document !== 'undefined' && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled)

/**
 * Full screen for one element. Uses the Fullscreen API where the browser allows
 * it (with the webkit prefix for older Safari). Where it does not (iPhone
 * Safari, embedded web views) it falls back to an "expanded" mode: the caller
 * pins the element over the page with fixed positioning, page scroll is locked
 * and Escape closes it.
 *
 * Returns { mode: 'native' | 'expanded' | null, isFullscreen, toggle, exit }.
 */
export function useFullscreen(ref) {
  const [mode, setMode] = useState(null)

  // Track native full screen, including exits through Escape or browser UI.
  useEffect(() => {
    const onChange = () => {
      const active = fullscreenElement()
      setMode((m) => (active && active === ref.current ? 'native' : m === 'native' ? null : m))
    }
    document.addEventListener('fullscreenchange', onChange)
    document.addEventListener('webkitfullscreenchange', onChange)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      document.removeEventListener('webkitfullscreenchange', onChange)
    }
  }, [ref])

  // Expanded fallback: lock page scroll and close on Escape.
  useEffect(() => {
    if (mode !== 'expanded') return
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') setMode(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [mode])

  // Leaving the page while in native full screen should not strand the user there.
  useEffect(
    () => () => {
      const el = ref.current
      if (el && fullscreenElement() === el) {
        const exitFn = document.exitFullscreen || document.webkitExitFullscreen
        exitFn?.call(document)?.catch?.(() => {})
      }
    },
    [ref],
  )

  const enter = useCallback(async () => {
    const el = ref.current
    if (!el) return
    if (nativeSupported()) {
      try {
        if (el.requestFullscreen) {
          await el.requestFullscreen({ navigationUI: 'hide' })
          return
        }
        if (el.webkitRequestFullscreen) {
          el.webkitRequestFullscreen()
          return
        }
      } catch {
        // Refused (for example inside some embedded browsers): use the fallback.
      }
    }
    setMode('expanded')
  }, [ref])

  const exit = useCallback(() => {
    if (fullscreenElement()) {
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen
      exitFn?.call(document)?.catch?.(() => {})
    }
    setMode(null)
  }, [])

  const toggle = useCallback(() => (mode ? exit() : enter()), [mode, enter, exit])

  return { mode, isFullscreen: mode !== null, toggle, exit }
}
