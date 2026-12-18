import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, GraduationCap, Inbox, LoaderCircle, Presentation, Search, SearchX, UsersRound, X } from 'lucide-react'
import { searchApi } from '../../services/adminApi.js'
import { getErrorMessage } from '../../services/http.js'
import { useDebounce } from '../../hooks/useDebounce.js'
import { useDismiss } from '../../hooks/useDismiss.js'

const TYPES = {
  student: { label: 'O‘quvchi', icon: GraduationCap },
  teacher: { label: 'O‘qituvchi', icon: Presentation },
  group: { label: 'Guruh', icon: UsersRound },
  course: { label: 'Kurs', icon: BookOpen },
  application: { label: 'Ariza', icon: Inbox },
}

/**
 * Header search across students, teachers, groups, courses and applications (TZ §5).
 * Keyboard: "/" or Ctrl+K to focus, arrows to move, Enter to open, Escape to close.
 * On phones it starts as an icon button and expands over the header.
 */
export default function GlobalSearch({ compact = false }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [active, setActive] = useState(-1)
  const [result, setResult] = useState({ query: '', items: [], error: '' })
  const boxRef = useRef(null)
  const inputRef = useRef(null)
  const listId = useId()

  const term = useDebounce(query.trim(), 250)
  const ready = term.length >= 2

  useEffect(() => {
    if (!ready) return undefined
    const controller = new AbortController()
    searchApi
      .search(term, { signal: controller.signal })
      .then((items) => setResult({ query: term, items, error: '' }))
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ query: term, items: [], error: getErrorMessage(error) })
      })
    return () => controller.abort()
  }, [term, ready])

  const fresh = ready && result.query === term
  const items = fresh ? result.items : []
  const loading = query.trim().length >= 2 && !fresh
  const activeIndex = active < items.length ? active : -1

  const close = useCallback(() => {
    setOpen(false)
    setExpanded(false)
  }, [])
  useDismiss(boxRef, open || expanded, close)

  // Focus now if the field is on screen; on phones it appears after the next render.
  const focusField = () => {
    if (inputRef.current) inputRef.current.focus()
    else requestAnimationFrame(() => inputRef.current?.focus())
  }

  useEffect(() => {
    const onKey = (event) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || event.target.isContentEditable
      if ((event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !typing)) {
        event.preventDefault()
        setExpanded(true)
        setOpen(true)
        if (inputRef.current) inputRef.current.focus()
        else requestAnimationFrame(() => inputRef.current?.focus())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const go = (item) => {
    navigate(item.link)
    setQuery('')
    close()
    inputRef.current?.blur()
  }

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActive(Math.min(items.length - 1, activeIndex + 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive(Math.max(0, activeIndex - 1))
    } else if (event.key === 'Enter' && items[activeIndex]) {
      event.preventDefault()
      go(items[activeIndex])
    } else if (event.key === 'Escape') {
      close()
      inputRef.current?.blur()
    }
  }

  const showPanel = open && query.trim().length >= 2
  const showField = !compact || expanded

  return (
    <div ref={boxRef} className={`adm-search${compact ? ' adm-search--compact' : ''}${expanded ? ' is-expanded' : ''}`}>
      {compact && !expanded && (
        <button
          type="button"
          className="adm-icon-btn"
          aria-label="Qidirish"
          onClick={() => {
            setExpanded(true)
            setOpen(true)
            focusField()
          }}
        >
          <Search size={20} aria-hidden="true" />
        </button>
      )}

      {showField && (
        <div className="adm-search__field">
          <Search size={18} className="adm-search__icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded={showPanel}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
            aria-label="Global qidiruv"
            placeholder="O‘quvchi, telefon, guruh…"
            value={query}
            maxLength={100}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(-1)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
          />
          {!compact && !query && <kbd className="adm-search__kbd" aria-hidden="true">/</kbd>}
          {compact && (
            <button type="button" className="adm-search__close" onClick={close} aria-label="Qidiruvni yopish">
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {showPanel && (
        <div className="adm-popover adm-search__panel">
          {loading && (
            <p className="adm-search__state" role="status">
              <LoaderCircle size={16} className="spin" aria-hidden="true" /> Qidirilmoqda…
            </p>
          )}
          {!loading && result.error && <p className="adm-search__state adm-search__state--error">{result.error}</p>}
          {!loading && !result.error && items.length === 0 && (
            <p className="adm-search__state" role="status">
              <SearchX size={16} aria-hidden="true" /> “{term}” bo‘yicha hech narsa topilmadi
            </p>
          )}
          <ul id={listId} role="listbox" aria-label="Qidiruv natijalari" hidden={loading || items.length === 0}>
            {items.map((item, i) => {
              const type = TYPES[item.type]
              return (
                <li
                  key={`${item.type}-${item.id}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === activeIndex}
                  className={`adm-search__item${i === activeIndex ? ' is-active' : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go(item)}
                >
                  <span className="adm-search__type" aria-hidden="true">
                    <type.icon size={16} />
                  </span>
                  <span className="adm-search__text">
                    <strong>{item.title}</strong>
                    {item.subtitle && <small>{item.subtitle}</small>}
                  </span>
                  <span className="adm-search__label">{type.label}</span>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
