import { useCallback, useLayoutEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * List filters kept in the URL (?page=2&q=ali&status=active), so a refresh, the
 * back button or a shared link shows the same list.
 *   const DEFAULTS = { page: 1, q: '', status: '' }   // module-level constant
 *   const [params, setParams] = useListParams(DEFAULTS)
 * Changing any filter other than `page` goes back to page 1; pass `page` in the
 * same patch to keep it (e.g. when opening a record with ?id=).
 */
export function useListParams(defaults) {
  const [search, setSearch] = useSearchParams()
  // The latest URL. react-router's functional update receives the search params of
  // the render that created the callback, so a delayed call (the debounced search
  // box) would otherwise undo a change made in between, such as opening a record.
  const latest = useRef(search)
  useLayoutEffect(() => {
    latest.current = search
  })

  const params = useMemo(() => {
    const result = {}
    for (const [key, fallback] of Object.entries(defaults)) {
      const raw = search.get(key)
      if (raw === null) result[key] = fallback
      else if (typeof fallback === 'number') result[key] = Number.parseInt(raw, 10) || fallback
      else if (typeof fallback === 'boolean') result[key] = raw === 'true'
      else result[key] = raw
    }
    return result
  }, [search, defaults])

  const update = useCallback(
    (patch) => {
      const next = new URLSearchParams(latest.current)
      for (const [key, value] of Object.entries(patch)) {
        if (value === '' || value === null || value === undefined || value === defaults[key]) next.delete(key)
        else next.set(key, String(value))
      }
      if (!('page' in patch)) next.delete('page')
      latest.current = next
      setSearch(next, { replace: true })
    },
    [setSearch, defaults],
  )

  return [params, update]
}
