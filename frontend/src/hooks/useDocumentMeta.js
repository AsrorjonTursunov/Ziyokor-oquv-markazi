import { useEffect } from 'react'

const setMeta = (selector, value) => {
  const el = document.head.querySelector(selector)
  if (!el || value === undefined) return undefined
  const previous = el.getAttribute('content')
  el.setAttribute('content', value)
  return () => el.setAttribute('content', previous)
}

/**
 * Page title and description for search engines and link previews (the tags exist
 * in index.html); the previous values come back when the page is left.
 */
export function useDocumentMeta({ title, description }) {
  useEffect(() => {
    const previousTitle = document.title
    document.title = title
    const restore = [
      setMeta('meta[name="description"]', description),
      setMeta('meta[property="og:title"]', title),
      setMeta('meta[property="og:description"]', description),
    ]
    return () => {
      document.title = previousTitle
      restore.forEach((fn) => fn?.())
    }
  }, [title, description])
}
