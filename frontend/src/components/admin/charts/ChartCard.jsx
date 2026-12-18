import { useState } from 'react'
import { ChartColumn, Table2 } from 'lucide-react'
import { Card, DataTable, EmptyState, Skeleton } from '../../ui/index.js'

/**
 * A chart in a card, with its legend and a table view of the same numbers.
 * legend: [{ label, color }] for two or more series (none for one series).
 * table: { columns, rows, rowKey } in DataTable form.
 */
export function ChartCard({ title, description, actions, legend, table, empty = false, emptyText, loading = false, height = 240, children, className = '' }) {
  const [view, setView] = useState('chart')
  const canToggle = table && !empty && !loading
  const toggle = canToggle && (
    <button
      type="button"
      className="chart-toggle"
      aria-pressed={view === 'table'}
      onClick={() => setView((v) => (v === 'chart' ? 'table' : 'chart'))}
    >
      {view === 'chart' ? <Table2 size={15} aria-hidden="true" /> : <ChartColumn size={15} aria-hidden="true" />}
      {view === 'chart' ? 'Jadval' : 'Grafik'}
    </button>
  )

  return (
    <Card
      title={title}
      description={description}
      className={`chart-card ${className}`.trim()}
      actions={actions || toggle ? <>{actions}{toggle}</> : undefined}
    >
      {loading ? (
        <Skeleton height={height} />
      ) : empty ? (
        <EmptyState compact icon={ChartColumn} title="Hali ma’lumot yo‘q" description={emptyText} />
      ) : view === 'table' ? (
        <DataTable columns={table.columns} rows={table.rows} rowKey={table.rowKey} caption={title} />
      ) : (
        <>
          {legend && (
            <ul className="chart-legend" aria-label="Belgilar">
              {legend.map((item) => (
                <li key={item.label}>
                  <span className="chart-legend__swatch" style={{ background: item.color }} aria-hidden="true" />
                  {item.label}
                </li>
              ))}
            </ul>
          )}
          <div className="chart-plot" style={{ minHeight: height }}>{children}</div>
        </>
      )}
    </Card>
  )
}
