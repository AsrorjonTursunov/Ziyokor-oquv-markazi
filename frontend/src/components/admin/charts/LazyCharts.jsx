import { lazy, Suspense } from 'react'
import { Skeleton } from '../../ui/index.js'

// The chart library is a separate download, fetched the first time a chart is drawn.
const load = () => import('./Charts.jsx')
const Column = lazy(() => load().then((m) => ({ default: m.ColumnChart })))
const Trend = lazy(() => load().then((m) => ({ default: m.TrendChart })))
const Ranked = lazy(() => load().then((m) => ({ default: m.RankedBars })))

export function ColumnChart(props) {
  return (
    <Suspense fallback={<Skeleton height={props.height ?? 240} />}>
      <Column {...props} />
    </Suspense>
  )
}

export function TrendChart(props) {
  return (
    <Suspense fallback={<Skeleton height={props.height ?? 240} />}>
      <Trend {...props} />
    </Suspense>
  )
}

export function RankedBars(props) {
  return (
    <Suspense fallback={<Skeleton height={Math.max(120, (props.data?.length ?? 3) * 36 + 8)} />}>
      <Ranked {...props} />
    </Suspense>
  )
}
