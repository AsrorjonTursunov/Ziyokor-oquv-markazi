import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * The open tab, kept in ?tab= so a reload, the back button and links
 * (e.g. /admin/students/5?tab=payments) open the same tab.
 */
export function useTabParam(values, fallback = values[0]) {
  const [searchParams, setSearchParams] = useSearchParams()
  const current = searchParams.get('tab')
  const tab = values.includes(current) ? current : fallback
  const setTab = useCallback(
    (value) =>
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (value === fallback) next.delete('tab')
          else next.set('tab', value)
          return next
        },
        { replace: true },
      ),
    [fallback, setSearchParams],
  )
  return [tab, setTab]
}
