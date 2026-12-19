import { useCallback, useState } from 'react'

/**
 * The course shown in the page's application form. `choose(name)` fills it in,
 * scrolls to the form (#ariza) and puts the cursor in the name field.
 */
export function useCourseChoice(initial = '') {
  const [course, setCourse] = useState(initial)
  const choose = useCallback((name) => {
    setCourse(name)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    document.getElementById('ariza')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    window.setTimeout(() => document.getElementById('apply-name')?.focus({ preventScroll: true }), reduce ? 0 : 450)
  }, [])
  return [course, setCourse, choose]
}
