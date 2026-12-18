import { useEffect } from 'react'

/** Public 404 page (previously every unknown address silently redirected to "/"). */
export default function NotFound() {
  useEffect(() => {
    document.title = 'Sahifa topilmadi — ZIYOKOR'
    return () => {
      document.title = 'ZIYOKOR o‘quv markazi'
    }
  }, [])
  return (
    <main>
      <section className="not-found">
        <h2>Sahifa topilmadi</h2>
        <p>Siz qidirgan sahifa mavjud emas yoki ko‘chirilgan.</p>
        <a className="btn" href="/">Bosh sahifaga qaytish</a>
      </section>
    </main>
  )
}
