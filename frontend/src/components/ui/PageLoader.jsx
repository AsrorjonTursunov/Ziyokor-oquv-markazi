import { LoaderCircle } from 'lucide-react'

/** Loading state for a whole page or the area where a page will appear. */
export default function PageLoader({ full = false, label = 'Yuklanmoqda…' }) {
  return (
    <div className={`page-loader${full ? ' page-loader--full' : ''}`} role="status" aria-live="polite">
      <LoaderCircle size={32} className="spin" color="var(--green)" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
