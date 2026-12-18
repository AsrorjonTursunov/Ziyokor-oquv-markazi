import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Skeleton } from './StateViews.jsx'
import { formatNumber } from '../../utils/format.js'

/**
 * Responsive table (TZ §20): a normal table on wide screens, stacked cards on phones.
 * columns: [{ key, header, render?: (row) => node, align?: 'left'|'right'|'center', width?, primary? }]
 * The `primary` column becomes the card title on phones.
 */
export function DataTable({ columns, rows, rowKey = 'id', loading = false, skeletonRows = 5, empty, onRowClick, caption }) {
  if (!loading && rows.length === 0 && empty) return empty

  return (
    <div className="ui-table-wrap">
      <table className="ui-table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" style={{ width: c.width, textAlign: c.align }}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: skeletonRows }, (_, i) => (
                <tr key={`s${i}`} className="ui-table__skeleton">
                  {columns.map((c) => (
                    <td key={c.key} data-label={c.header}>
                      <Skeleton width={c.primary ? '70%' : '50%'} />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row) => (
                <tr
                  key={row[rowKey]}
                  className={onRowClick ? 'ui-table__row--link' : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={onRowClick ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onRowClick(row)) : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                >
                  {columns.map((c) => (
                    <td key={c.key} data-label={c.header} className={c.primary ? 'ui-table__primary' : undefined} style={{ textAlign: c.align }}>
                      {c.render ? c.render(row) : row[c.key]}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}

/** Page numbers with ellipsis: 1 … 4 5 6 … 12 */
function pageList(page, pages) {
  const set = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages))
  const sorted = [...set].sort((a, b) => a - b)
  return sorted.flatMap((p, i) => (i > 0 && p - sorted[i - 1] > 1 ? ['…', p] : [p]))
}

export function Pagination({ page, pageSize, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (total === 0) return null
  const from = (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <nav className="ui-pagination" aria-label="Sahifalar">
      <p className="ui-pagination__summary">
        {formatNumber(from)}–{formatNumber(to)} / {formatNumber(total)}
      </p>
      <div className="ui-pagination__pages">
        <button type="button" onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Oldingi sahifa">
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        {pageList(page, pages).map((p, i) =>
          p === '…' ? (
            <span key={`gap${i}`} className="ui-pagination__gap">…</span>
          ) : (
            <button key={p} type="button" onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined}>
              {p}
            </button>
          ),
        )}
        <button type="button" onClick={() => onChange(page + 1)} disabled={page >= pages} aria-label="Keyingi sahifa">
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </nav>
  )
}
