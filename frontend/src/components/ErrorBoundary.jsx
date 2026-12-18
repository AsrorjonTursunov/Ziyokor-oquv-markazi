import { Component } from 'react'

// After a deployment the old JavaScript files are gone; a page opened before the
// update then fails to load the next part of the app. Reloading fixes it.
const isChunkLoadError = (error) =>
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
    String(error?.message ?? error),
  )

/** Last line of defence: shows a friendly screen instead of a blank page. */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('UI xatosi:', error, info?.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const outdated = isChunkLoadError(error)
    return (
      <main className="crash" role="alert">
        <h1>{outdated ? 'Tizim yangilandi' : 'Kutilmagan xatolik'}</h1>
        <p>
          {outdated
            ? 'Sahifaning yangi versiyasi mavjud. Davom etish uchun sahifani yangilang.'
            : 'Sahifani ko‘rsatishda xatolik yuz berdi. Sahifani yangilab ko‘ring.'}
        </p>
        <button type="button" onClick={() => window.location.reload()}>
          Sahifani yangilash
        </button>
      </main>
    )
  }
}
