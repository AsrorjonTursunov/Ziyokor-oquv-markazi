import { useState } from 'react'

/** The first `limit` items, with a switch to show all of them. */
export function useShowMore(items, limit) {
  const [all, setAll] = useState(false)
  const hidden = Math.max(0, items.length - limit)
  return {
    visible: all || !hidden ? items : items.slice(0, limit),
    hidden,
    expanded: all,
    toggle: () => setAll((v) => !v),
  }
}
