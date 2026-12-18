import { forwardRef, useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { formatNumber } from '../../utils/format.js'
import { WEEKDAYS } from '../../utils/labels.js'

/**
 * List search box (TZ §20). Reports the trimmed text after typing pauses, or at
 * once on Enter / clear. `value` is the applied search (e.g. from the URL).
 */
export function SearchInput({ value, onChange, placeholder = 'Qidirish…', label = 'Qidirish', delay = 300 }) {
  const [text, setText] = useState(value)
  const [applied, setApplied] = useState(value)
  // Follow outside changes (back button, "clear filters") without eating a space being typed.
  if (value !== applied) {
    setApplied(value)
    if (value !== text.trim()) setText(value)
  }
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const emit = (next, immediately = false) => {
    clearTimeout(timer.current)
    if (immediately) onChange(next.trim())
    else timer.current = setTimeout(() => onChange(next.trim()), delay)
  }

  return (
    <span className="ui-search">
      <Search size={18} className="ui-search__icon" aria-hidden="true" />
      <input
        type="search"
        className="ui-input ui-input--with-icon"
        value={text}
        placeholder={placeholder}
        aria-label={label}
        maxLength={100}
        onChange={(e) => {
          setText(e.target.value)
          emit(e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            emit(text, true)
          }
        }}
      />
      {text && (
        <button
          type="button"
          className="ui-search__clear"
          aria-label="Qidiruvni tozalash"
          onClick={() => {
            setText('')
            emit('', true)
          }}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </span>
  )
}

/** Search and filters above a list. */
export function Toolbar({ children, actions }) {
  return (
    <div className="ui-toolbar">
      <div className="ui-toolbar__filters">{children}</div>
      {actions && <div className="ui-toolbar__actions">{actions}</div>}
    </div>
  )
}

/**
 * Whole so‘m with thousands separators while typing. `value` is a number or ''.
 */
export const MoneyInput = forwardRef(function MoneyInput({ value, onChange, className = '', ...rest }, ref) {
  const display = value === '' || value === null || value === undefined ? '' : formatNumber(value)
  return (
    <span className="ui-input-wrap">
      <input
        ref={ref}
        className={`ui-input ui-input--with-suffix ${className}`.trim()}
        inputMode="numeric"
        autoComplete="off"
        value={display}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 10)
          onChange(digits === '' ? '' : Number(digits))
        }}
        {...rest}
      />
      <span className="ui-input-wrap__suffix" aria-hidden="true">so‘m</span>
    </span>
  )
})

/** Lesson days as toggle buttons. `value` is an array of ISO weekdays. */
export function WeekdayPicker({ value = [], onChange, id, 'aria-invalid': invalid, 'aria-describedby': describedBy }) {
  const toggle = (day) => onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day].sort((a, b) => a - b))
  return (
    <div id={id} className="ui-weekdays" role="group" aria-invalid={invalid} aria-describedby={describedBy}>
      {WEEKDAYS.map((day) => (
        <button
          key={day.value}
          type="button"
          className="ui-weekdays__day"
          aria-pressed={value.includes(day.value)}
          aria-label={day.label}
          title={day.label}
          onClick={() => toggle(day.value)}
        >
          {day.short}
        </button>
      ))}
    </div>
  )
}

/** Checkbox with its label. */
export function Checkbox({ label, hint, checked, onChange, id }) {
  return (
    <label className="ui-check" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  )
}

/** Tabs for sections of one page. tabs: [{ value, label, count? }] */
export function Tabs({ tabs, value, onChange, label }) {
  const refs = useRef({})
  const move = (index) => {
    const tab = tabs[(index + tabs.length) % tabs.length]
    onChange(tab.value)
    refs.current[tab.value]?.focus()
  }
  // On narrow screens the tab row scrolls sideways: keep the selected tab in view
  // (scrolling only the row, never the page).
  useEffect(() => {
    const el = refs.current[value]
    const list = el?.parentElement
    if (!list || list.scrollWidth <= list.clientWidth) return
    const box = list.getBoundingClientRect()
    const tab = el.getBoundingClientRect()
    if (tab.left < box.left) list.scrollLeft -= box.left - tab.left + 16
    else if (tab.right > box.right) list.scrollLeft += tab.right - box.right + 16
  }, [value])
  return (
    <div className="ui-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab, index) => (
        <button
          key={tab.value}
          ref={(el) => (refs.current[tab.value] = el)}
          type="button"
          role="tab"
          id={`tab-${tab.value}`}
          aria-controls={`panel-${tab.value}`}
          aria-selected={tab.value === value}
          tabIndex={tab.value === value ? 0 : -1}
          className="ui-tabs__tab"
          onClick={() => onChange(tab.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') move(index + 1)
            if (e.key === 'ArrowLeft') move(index - 1)
          }}
        >
          {tab.label}
          {tab.count !== undefined && <span className="ui-tabs__count">{tab.count}</span>}
        </button>
      ))}
    </div>
  )
}

/** The panel that belongs to the selected tab. */
export function TabPanel({ value, children }) {
  return (
    <div role="tabpanel" id={`panel-${value}`} aria-labelledby={`tab-${value}`} className="ui-tabpanel">
      {children}
    </div>
  )
}

/** Label / value pairs. items: [{ label, value }] — empty values show a dash. */
export function InfoList({ items, columns = 2 }) {
  return (
    <dl className={`ui-info ui-info--${columns}`}>
      {items.map((item) => (
        <div key={item.label} className={item.wide ? 'ui-info__wide' : undefined}>
          <dt>{item.label}</dt>
          <dd>{item.value === '' || item.value === null || item.value === undefined ? '—' : item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * An amount in so‘m. The digits never split; in a narrow statistic card the
 * currency may move to the next line instead of the amount being cut off.
 */
export function Money({ value }) {
  return (
    <span className="ui-money">
      <span className="nowrap">{formatNumber(value)}</span> so‘m
    </span>
  )
}

/** Money with debt / prepayment colouring. A positive balance is debt. */
export function Balance({ value }) {
  const debt = value > 0
  const tone = !value ? '' : debt ? ' ui-amount--debt' : ' ui-amount--credit'
  return (
    <span className={`ui-amount${tone}`}>
      <span className="nowrap">
        {value < 0 ? '+' : ''}
        {formatNumber(Math.abs(value || 0))}
      </span>{' '}
      so‘m
    </span>
  )
}
