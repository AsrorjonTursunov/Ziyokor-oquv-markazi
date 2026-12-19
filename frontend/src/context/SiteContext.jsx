import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { fetchSite } from '../services/api.js'
import { FALLBACK_SITE } from '../utils/site.js'

const SiteContext = createContext({ site: FALLBACK_SITE, status: 'loading', reload: () => {} })

/**
 * Loads the website content once. If the API cannot be reached the page keeps working
 * with the static content (status "offline") and offers to try again (reload).
 */
export function SiteProvider({ children }) {
  const [state, setState] = useState({ site: FALLBACK_SITE, status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchSite({ signal: controller.signal })
      .then((site) => setState({ site, status: 'ready' }))
      .catch(() => !controller.signal.aborted && setState((s) => ({ site: s.status === 'ready' ? s.site : FALLBACK_SITE, status: 'offline' })))
    return () => controller.abort()
  }, [attempt])

  const reload = useCallback(() => {
    setState((s) => ({ ...s, status: 'loading' }))
    setAttempt((n) => n + 1)
  }, [])

  const value = useMemo(() => ({ ...state, reload }), [state, reload])
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>
}

export function useSite() {
  return useContext(SiteContext)
}
