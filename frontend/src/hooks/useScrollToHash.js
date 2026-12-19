import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Scrolling for the website's links: "/#kurslar" scrolls to the section (smoothly on
 * the same page, waiting for it to render after loading or a page change), a link to
 * another page starts at its top, and Back/Forward leaves the browser's position.
 */
export function useScrollToHash() {
  const { pathname, hash, key } = useLocation()
  const navigationType = useNavigationType()
  const previous = useRef(null)

  useEffect(() => {
    const first = previous.current === null
    const samePage = previous.current === pathname
    previous.current = pathname
    // 'instant', not 'auto': 'auto' follows the page's CSS scroll-behavior, which is smooth.
    const behavior = first || !samePage || reducedMotion() ? 'instant' : 'smooth'

    if (!hash) {
      if (!first && navigationType !== 'POP') window.scrollTo({ top: 0, behavior })
      return undefined
    }
    const id = decodeURIComponent(hash.slice(1))
    let frame = 0
    let tries = 0
    const go = () => {
      const target = document.getElementById(id)
      if (target) target.scrollIntoView({ behavior, block: 'start' })
      else if (tries++ < 90) frame = requestAnimationFrame(go)
    }
    go()
    return () => cancelAnimationFrame(frame)
  }, [pathname, hash, key, navigationType])
}
