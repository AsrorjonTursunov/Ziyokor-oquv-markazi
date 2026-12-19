import { useCallback, useEffect, useRef, useState } from 'react'
import { X, ZoomIn } from 'lucide-react'
import { reveal } from '../../hooks/useReveal.js'
import { useShowMore } from '../../hooks/useShowMore.js'
import { formatScore } from '../../utils/results.js'
import { examMonth, resultSkills } from '../../utils/site.js'
import { MoreButton, Section } from './Section.jsx'

const examLine = (result) => [result.examName, examMonth(result.examDate)].filter(Boolean).join(' · ')

function Result({ result, index, onOpen }) {
  const skills = resultSkills(result)
  const hasOverall = result.overall !== null && result.overall !== undefined
  // The badge shows the CEFR level; without one, the overall score.
  const badge = result.cefrLevel || (hasOverall ? formatScore(result.overall) : null)
  return (
    <li className="result" {...reveal(index % 4)}>
      <div className="result__top">
        {badge && (
          <span className="result__badge" aria-label={result.cefrLevel ? `CEFR darajasi ${result.cefrLevel}` : `Umumiy ball ${badge}`}>
            {badge}
          </span>
        )}
        <div>
          <h3>{result.name}</h3>
          <p className="result__exam">{examLine(result)}</p>
        </div>
      </div>
      {hasOverall && result.cefrLevel && (
        <p className="result__overall">
          Umumiy natija <strong>{formatScore(result.overall)}</strong>
        </p>
      )}
      {skills.length > 0 && (
        <dl className="result__skills">
          {skills.map((s) => (
            <div key={s.key}>
              <dt>
                <abbr title={s.label}>{s.short}</abbr>
              </dt>
              <dd>{formatScore(s.value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {result.certificateUrl && (
        <button type="button" className="result__cert" onClick={() => onOpen(result)}>
          <img src={result.certificateUrl} alt="" loading="lazy" width="320" height="180" />
          <span>
            <ZoomIn size={16} aria-hidden="true" /> Sertifikatni ko‘rish<span className="sr-only">: {result.name}</span>
          </span>
        </button>
      )}
    </li>
  )
}

/** The certificate in a modal window (native dialog: Escape, focus return, backdrop click). */
function CertificateDialog({ result, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return undefined
    if (!dialog.open) dialog.showModal()
    dialog.addEventListener('close', onClose)
    // No dialog.close() here: its "close" event arrives later and, after a re-run of
    // this effect (React StrictMode), would shut the dialog at once. On unmount the
    // element leaves the page, which ends the modal state anyway.
    return () => dialog.removeEventListener('close', onClose)
  }, [onClose])
  const title = `${result.name} — ${examLine(result)}`
  return (
    <dialog ref={ref} className="cert-dialog" aria-label={`Sertifikat: ${title}`} onClick={(e) => e.target === e.currentTarget && ref.current.close()}>
      <figure>
        <img src={result.certificateUrl} alt={`Sertifikat: ${title}`} />
        <figcaption>{title}</figcaption>
      </figure>
      <button type="button" className="cert-dialog__close" onClick={() => ref.current.close()} aria-label="Yopish">
        <X size={22} aria-hidden="true" />
      </button>
    </dialog>
  )
}

/** Published exam results with short names only (TZ §4, §14). Not rendered when there are none. */
export function Results({ results }) {
  const more = useShowMore(results, 8)
  const [open, setOpen] = useState(null)
  const close = useCallback(() => setOpen(null), [])
  return (
    <Section
      id="natijalar"
      tone="dark"
      head="split"
      eyebrow="Natijalar"
      title="O‘quvchilarimiz natijalari"
      lead="Imtihon natijalari, sertifikatlar va yutuqlar: CEFR darajasi va har bir ko‘nikma bo‘yicha ball."
      className="results"
    >
      <ul className="cards cards--4" id="result-list">
        {more.visible.map((r, i) => (
          <Result key={r.id} result={r} index={i} onOpen={setOpen} />
        ))}
      </ul>
      <MoreButton more={more} label="Barcha natijalar" controls="result-list" />
      {open && <CertificateDialog result={open} onClose={close} />}
    </Section>
  )
}
