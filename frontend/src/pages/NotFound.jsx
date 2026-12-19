import { useEffect } from 'react'
import { ArrowLeft } from 'lucide-react'

/** Public 404 page (previously every unknown address silently redirected to "/"). */
export default function NotFound() {
  useEffect(() => {
    document.title = 'Sahifa topilmadi — ZIYOKOR'
    return () => {
      document.title = 'ZIYOKOR o‘quv markazi'
    }
  }, [])
  return (
    <section className="not-found" aria-labelledby="not-found-title">
      <div className="wrap not-found__inner">
        <p className="not-found__code" aria-hidden="true">
          404
        </p>
        <h2 id="not-found-title">Sahifa topilmadi</h2>
        <p>Siz qidirgan sahifa mavjud emas yoki ko‘chirilgan.</p>
        <a className="btn btn--gold btn--lg" href="/">
          <ArrowLeft size={18} aria-hidden="true" /> Bosh sahifaga qaytish
        </a>
      </div>
    </section>
  )
}
