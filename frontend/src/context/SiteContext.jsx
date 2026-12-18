import { createContext, useContext, useEffect, useState } from 'react'
import { fetchSite } from '../services/api.js'
import { FALLBACK_SITE } from '../utils/site.js'

const SiteContext = createContext({ site: FALLBACK_SITE, status: 'loading' })

/** Loads the website content once; falls back to the static content on failure. */
export function SiteProvider({ children }) {
  const [state, setState] = useState({ site: FALLBACK_SITE, status: 'loading' })
  useEffect(() => {
    const controller = new AbortController()
    fetchSite({ signal: controller.signal })
      .then((site) => setState({ site, status: 'ready' }))
      .catch(() => !controller.signal.aborted && setState({ site: FALLBACK_SITE, status: 'offline' }))
    return () => controller.abort()
  }, [])
  return <SiteContext.Provider value={state}>{children}</SiteContext.Provider>
}

export function useSite() {
  return useContext(SiteContext)
}
