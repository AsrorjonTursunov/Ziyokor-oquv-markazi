import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../services/http.js'

/**
 * Loads data with loading / error / reload handling and cancels stale requests.
 *   const { data, loading, error, reload } = useApi((opts) => api.list(params, opts), [params])
 * The fetcher receives { signal } to pass to axios. `deps` must be JSON-serialisable.
 * reload({ silent: true }) refreshes in the background without showing the loading state.
 */
export function useApi(fetcher, deps = [], { immediate = true } = {}) {
  const [state, setState] = useState({ data: null, error: '', loading: immediate })
  const fetcherRef = useRef(fetcher)
  const controllerRef = useRef(null)

  useLayoutEffect(() => {
    fetcherRef.current = fetcher
  })

  const run = useCallback(async ({ silent = false } = {}) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    if (!silent) setState((s) => ({ ...s, loading: true, error: '' }))
    try {
      const data = await fetcherRef.current({ signal: controller.signal })
      if (!controller.signal.aborted) setState({ data, error: '', loading: false })
      return data
    } catch (error) {
      if (controller.signal.aborted) return undefined
      setState((s) => ({ ...s, error: getErrorMessage(error), loading: false }))
      return undefined
    }
  }, [])

  // Re-run whenever the caller's (JSON-serialisable) dependencies change.
  const depsKey = JSON.stringify(deps)

  useEffect(() => {
    if (immediate) run()
    return () => controllerRef.current?.abort()
  }, [run, immediate, depsKey])

  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater }))
  }, [])

  return { ...state, reload: run, setData }
}
