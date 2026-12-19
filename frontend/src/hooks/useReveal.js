import { useLayoutEffect } from 'react'

const SELECTOR = '[data-reveal]:not([data-shown])'

/**
 * Scroll reveal: elements marked data-reveal inside `rootRef` fade in once, when they
 * first come into view. Elements added later (show more, another page) are picked up
 * too. The state lives in data attributes React does not manage, so re-renders never
 * hide an element again. With reduced motion, or without IntersectionObserver,
 * nothing is ever hidden (site.css hides only under [data-motion]).
 */
export function useReveal(rootRef) {
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || typeof IntersectionObserver === 'undefined' || typeof MutationObserver === 'undefined') return undefined
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          // Measure again: content that arrived since (the site data) may have pushed the
          // element below the screen. It stays observed and shows when scrolled to.
          const box = entry.target.getBoundingClientRect()
          if (box.top >= window.innerHeight || box.bottom <= 0) continue
          entry.target.setAttribute('data-shown', '')
          io.unobserve(entry.target)
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
    )
    const watch = (node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return
      if (node.matches(SELECTOR)) io.observe(node)
      node.querySelectorAll(SELECTOR).forEach((el) => io.observe(el))
    }
    watch(root)
    const mo = new MutationObserver((records) => records.forEach((r) => r.addedNodes.forEach(watch)))
    mo.observe(root, { childList: true, subtree: true })
    root.setAttribute('data-motion', '')

    return () => {
      io.disconnect()
      mo.disconnect()
      // Without data-motion the CSS hides nothing, so no element stays invisible. Elements
      // are not marked shown here: React StrictMode re-runs this effect at once, and
      // marking them would skip the reveal of everything already on the page.
      root.removeAttribute('data-motion')
    }
  }, [rootRef])
}

/** Props for one revealed item; `index` staggers items in a row (capped, so long lists do not lag). */
export const reveal = (index = 0) => ({ 'data-reveal': '', style: { '--reveal-delay': `${Math.min(index, 5) * 70}ms` } })
