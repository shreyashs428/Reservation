import { useEffect, useState } from 'react'
import { api } from './api'

let cached = null
let inflight = null

/** Site config from /api/config, fetched once and shared by every component. */
export function useConfig() {
  const [config, setConfig] = useState(cached)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (cached) return
    let alive = true
    inflight ??= api.config().then((c) => (cached = c))
    inflight.then(
      (c) => alive && setConfig(c),
      (e) => {
        inflight = null
        if (alive) setError(e)
      },
    )
    return () => {
      alive = false
    }
  }, [])

  return { config, error, loading: !config && !error }
}
