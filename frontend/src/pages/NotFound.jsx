import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useDocumentMeta } from '../hooks/useDocumentMeta.js'

/** Public 404 page (unknown addresses do not silently redirect to "/"). */
export default function NotFound() {
  useDocumentMeta({ title: 'Sahifa topilmadi — ZIYOKOR', description: 'Siz qidirgan sahifa mavjud emas yoki ko‘chirilgan.' })
  return (
    <section className="not-found" aria-labelledby="not-found-title">
      <div className="wrap not-found__inner">
        <p className="not-found__code" aria-hidden="true">
          404
        </p>
        <h2 id="not-found-title">Sahifa topilmadi</h2>
        <p>Siz qidirgan sahifa mavjud emas yoki ko‘chirilgan.</p>
        <Link className="btn btn--gold btn--lg" to="/">
          <ArrowLeft size={18} aria-hidden="true" /> Bosh sahifaga qaytish
        </Link>
      </div>
    </section>
  )
}
