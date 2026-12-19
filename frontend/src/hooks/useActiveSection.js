import { useEffect, useState } from 'react'

/**
 * The id of the page section currently under the sticky header, for marking the
 * matching menu link. Sections are found by id; missing ones are ignored. With
 * `enabled` false (another page) nothing is marked.
 */
export function useActiveSection(ids, enabled = true) {
  const [active, setActive] = useState('')
  const key = ids.join(',')

  useEffect(() => {
    if (!enabled) return undefined
    const sections = key
      .split(',')
      .map((id) => document.getElementById(id))
      .filter(Boolean)
    if (!sections.length || typeof IntersectionObserver === 'undefined') return undefined
    const visible = new Map()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting)
        // The first section (in page order) that crosses the band below the header.
        setActive(sections.find((s) => visible.get(s.id))?.id ?? '')
      },
      { rootMargin: '-90px 0px -55% 0px' },
    )
    sections.forEach((s) => observer.observe(s))
    return () => observer.disconnect()
  }, [key, enabled])

  return enabled ? active : ''
}
