// Recharts implementations. Loaded on demand (see LazyCharts.jsx), so the
// chart library is downloaded only by pages that draw a chart.
import {
  Area, Bar, BarChart, CartesianGrid, ComposedChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { CHART_COLORS as C } from '../../../utils/chartFormat.js'

const TICK = { fill: C.text, fontSize: 12, fontFamily: 'Source Sans 3, system-ui, sans-serif' }
const identity = (v) => v

/** One tooltip for every series at the hovered position: value first, name second. */
function ChartTooltip({ active, payload, label, series, formatValue, formatLabel, extra }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="chart-tip">
      <p className="chart-tip__label">{formatLabel(label)}</p>
      <ul>
        {series.map((s) => (
          <li key={s.key}>
            <span className="chart-tip__key" style={{ background: s.color }} aria-hidden="true" />
            <strong>{formatValue(row[s.key], s.key)}</strong>
            <span>{s.label}</span>
          </li>
        ))}
        {extra?.(row).map((x) => (
          <li key={x.label} className="chart-tip__extra">
            <strong>{x.value}</strong>
            <span>{x.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const axes = ({ xKey, formatX, formatTick, yDomain }) => [
  <CartesianGrid key="grid" vertical={false} stroke={C.grid} />,
  <XAxis
    key="x"
    dataKey={xKey}
    tickFormatter={formatX}
    tick={TICK}
    tickLine={false}
    axisLine={{ stroke: C.axis }}
    interval="preserveStartEnd"
    minTickGap={14}
  />,
  <YAxis key="y" tickFormatter={formatTick} tick={TICK} tickLine={false} axisLine={false} width={58} allowDecimals={false} domain={yDomain} />,
]

/**
 * Columns over time or categories. series: [{ key, label, color }].
 * stacked: parts of one whole per column, separated by a 2px surface gap.
 */
export function ColumnChart({
  data, xKey, series, height = 240, stacked = false, formatValue = identity, formatTick = identity,
  formatX = identity, formatLabel = identity, extra, yDomain,
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={2} barCategoryGap="24%">
        {axes({ xKey, formatX, formatTick, yDomain })}
        <Tooltip
          cursor={{ fill: C.hover }}
          content={<ChartTooltip series={series} formatValue={formatValue} formatLabel={formatLabel} extra={extra} />}
        />
        {series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            fill={s.color}
            maxBarSize={24}
            stackId={stacked ? 'stack' : undefined}
            radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : 0}
            stroke={stacked ? '#FFFFFF' : undefined}
            strokeWidth={stacked ? 2 : 0}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

/** A trend over time: one series as a line with a light area wash, several as lines. */
export function TrendChart({
  data, xKey, series, height = 240, formatValue = identity, formatTick = identity, formatX = identity,
  formatLabel = identity, extra, yDomain,
}) {
  const single = series.length === 1
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        {axes({ xKey, formatX, formatTick, yDomain })}
        <Tooltip
          cursor={{ stroke: C.axis, strokeWidth: 1 }}
          content={<ChartTooltip series={series} formatValue={formatValue} formatLabel={formatLabel} extra={extra} />}
        />
        {series.map((s) => {
          const common = {
            dataKey: s.key,
            name: s.label,
            type: 'linear',
            stroke: s.color,
            strokeWidth: 2,
            dot: false,
            activeDot: { r: 4, fill: s.color, stroke: '#FFFFFF', strokeWidth: 2 },
            isAnimationActive: false,
          }
          return single ? <Area key={s.key} {...common} fill={s.color} fillOpacity={0.1} /> : <Line key={s.key} {...common} />
        })}
      </ComposedChart>
    </ResponsiveContainer>
  )
}

/** Ranked horizontal bars, largest first, with the value at each bar's tip. */
export function RankedBars({ data, labelKey, valueKey, label, color = C.green, formatValue = identity, labelWidth = 150 }) {
  const height = Math.max(120, data.length * 36 + 8)
  const short = (name) => (name.length > 22 ? `${name.slice(0, 21)}…` : name)
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 56, bottom: 0, left: 0 }} barCategoryGap="28%">
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis type="category" dataKey={labelKey} width={labelWidth} tick={TICK} tickLine={false} axisLine={false} tickFormatter={short} />
        <Tooltip
          cursor={{ fill: C.hover }}
          content={<ChartTooltip series={[{ key: valueKey, label, color }]} formatValue={formatValue} formatLabel={identity} />}
        />
        <Bar dataKey={valueKey} name={label} fill={color} maxBarSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
          <LabelList dataKey={valueKey} position="right" formatter={formatValue} style={{ ...TICK, fill: '#171A17' }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
