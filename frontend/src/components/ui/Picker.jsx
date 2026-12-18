import { useEffect, useId, useRef, useState } from 'react'
import { LoaderCircle, Search, X } from 'lucide-react'
import { getErrorMessage } from '../../services/http.js'

/**
 * Searchable picker for records loaded from the API (students, groups ...).
 *   <Picker value={student} onChange={setStudent} load={(q, opts) => studentsApi.options({ q }, opts)}
 *           getLabel={(s) => s.fullName} renderOption={(s) => …} />
 * Keyboard: ↑ ↓ to move, Enter to choose, Escape to close.
 */
export function Picker({
  value,
  onChange,
  load,
  getLabel,
  renderOption,
  placeholder = 'Ism yoki telefon bo‘yicha qidiring',
  emptyText = 'Hech narsa topilmadi.',
  id,
  disabled = false,
  'aria-invalid': invalid,
  'aria-describedby': describedBy,
}) {
  const listId = useId()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [state, setState] = useState({ items: [], loading: false, error: '' })
  const [active, setActive] = useState(0)
  const loadRef = useRef(load)
  const inputRef = useRef(null)
  const boxRef = useRef(null)

  useEffect(() => {
    loadRef.current = load
  })

  // Load matches while open; debounced, and stale answers are cancelled.
  useEffect(() => {
    if (!open) return undefined
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setState((s) => ({ ...s, loading: true, error: '' }))
      try {
        const items = await loadRef.current(text.trim(), { signal: controller.signal })
        if (!controller.signal.aborted) {
          setState({ items, loading: false, error: '' })
          setActive(0)
        }
      } catch (error) {
        if (!controller.signal.aborted) setState({ items: [], loading: false, error: getErrorMessage(error) })
      }
    }, 200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, text])

  // Close when focus or a click leaves the picker.
  useEffect(() => {
    if (!open) return undefined
    const onPointer = (e) => {
      if (!boxRef.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
  }, [open])

  const choose = (item) => {
    onChange(item)
    setOpen(false)
    setText('')
  }

  if (value) {
    return (
      <div className="ui-picker__chosen" id={id} aria-describedby={describedBy}>
        <span>{renderOption ? renderOption(value) : getLabel(value)}</span>
        {!disabled && (
          <button
            type="button"
            className="ui-picker__change"
            onClick={() => {
              onChange(null)
              setOpen(true)
              requestAnimationFrame(() => inputRef.current?.focus())
            }}
          >
            <X size={15} aria-hidden="true" /> O‘zgartirish
          </button>
        )}
      </div>
    )
  }

  const { items, loading, error } = state
  return (
    <div className="ui-picker" ref={boxRef}>
      <span className="ui-search">
        <Search size={18} className="ui-search__icon" aria-hidden="true" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && items[active] ? `${listId}-${active}` : undefined}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className="ui-input ui-input--with-icon"
          placeholder={placeholder}
          autoComplete="off"
          disabled={disabled}
          value={text}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setText(e.target.value)
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setOpen(true)
              setActive((i) => Math.min(i + 1, items.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((i) => Math.max(i - 1, 0))
            } else if (e.key === 'Enter' && open && items[active]) {
              e.preventDefault()
              choose(items[active])
            } else if (e.key === 'Escape' && open) {
              // Close the list only, not the modal around the picker.
              e.preventDefault()
              e.stopPropagation()
              setOpen(false)
            }
          }}
        />
        {loading && <LoaderCircle size={16} className="ui-search__clear spin" aria-hidden="true" />}
      </span>
      {open && (
        <ul className="ui-picker__list" id={listId} role="listbox">
          {error ? (
            <li className="ui-picker__state ui-picker__state--error">{error}</li>
          ) : !loading && items.length === 0 ? (
            <li className="ui-picker__state">{emptyText}</li>
          ) : (
            items.map((item, index) => (
              <li
                key={item.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className="ui-picker__option"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(item)}
                onMouseEnter={() => setActive(index)}
              >
                {renderOption ? renderOption(item) : getLabel(item)}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
