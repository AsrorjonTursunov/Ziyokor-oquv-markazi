import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Trophy, X, ZoomIn } from 'lucide-react'
import { reveal } from '../../hooks/useReveal.js'
import { useShowMore } from '../../hooks/useShowMore.js'
import { EXAM_TYPES, examTypeLabel, resultTitle } from '../../utils/labels.js'
import { formatScore } from '../../utils/results.js'
import { examMonth, resultSkills } from '../../utils/site.js'
import { MoreButton, Section } from './Section.jsx'

const hasScore = (v) => v !== null && v !== undefined
const typeOf = (r) =>
  r.examType ??
  (r.cefrLevel || /cefr|multilevel/i.test(r.examName ?? '') ? 'cefr' : /ielts/i.test(r.examName ?? '') ? 'ielts' : /milliy/i.test(r.examName ?? '') ? 'milliy' : 'other')
const withType = (r) => (r.examType ? r : { ...r, examType: typeOf(r) })
/** The big mark of a card: CEFR level, national grade, else the overall score. */
const markOf = (r) => r.cefrLevel || r.grade || (hasScore(r.overall) ? formatScore(r.overall) : null)
const markLabel = (r) =>
  r.cefrLevel ? `CEFR darajasi ${r.cefrLevel}` : r.grade ? `Daraja ${r.grade}` : `Umumiy ball ${formatScore(r.overall)}`

function Result({ result: raw, index, onOpen }) {
  const result = withType(raw)
  const skills = resultSkills(result)
  const mark = markOf(result)
  // With a level or grade as the mark, the score is shown on its own line.
  const scoreLine = hasScore(result.overall) && (result.cefrLevel || result.grade)
  return (
    <li className={`result${result.certificateUrl ? ' result--cert' : ''}`} {...reveal(index % 3)}>
      <div className="result__visual">
        {result.certificateUrl ? (
          <button type="button" className="result__cert" onClick={() => onOpen(result)}>
            <img src={result.certificateUrl} alt="" loading="lazy" width="480" height="340" />
            <span className="result__zoom">
              <ZoomIn size={16} aria-hidden="true" /> Sertifikatni ko‘rish<span className="sr-only">: {result.name}</span>
            </span>
          </button>
        ) : (
          <div className="result__medal" aria-hidden="true">
            <span className="result__ring" />
          </div>
        )}
        {mark ? (
          <span className="result__badge" aria-label={markLabel(result)}>
            {mark}
          </span>
        ) : (
          !result.certificateUrl && (
            <span className="result__badge result__badge--icon" aria-hidden="true">
              <Trophy size={40} strokeWidth={1.6} />
            </span>
          )
        )}
      </div>
      <div className="result__body">
        <p className="result__type">{examTypeLabel(result.examType)}</p>
        <h3>{result.name}</h3>
        <p className="result__exam">{[resultTitle(result), examMonth(result.examDate)].filter(Boolean).join(' · ')}</p>
        {scoreLine && (
          <p className="result__overall">
            {result.examType === 'milliy' ? 'Ball' : 'Umumiy natija'} <strong>{formatScore(result.overall)}</strong>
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
      </div>
    </li>
  )
}

/**
 * Certificates in a modal window (native dialog: Escape, focus return, backdrop click),
 * with previous / next (buttons and arrow keys) through the certificates on show.
 */
function CertificateDialog({ items, index, onIndex, onClose }) {
  const ref = useRef(null)
  const result = withType(items[index])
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

  const many = items.length > 1
  const go = (step) => onIndex((index + step + items.length) % items.length)
  const onKeyDown = (e) => {
    if (!many) return
    if (e.key === 'ArrowRight') go(1)
    else if (e.key === 'ArrowLeft') go(-1)
  }
  const title = `${result.name} — ${[resultTitle(result), examMonth(result.examDate)].filter(Boolean).join(' · ')}`
  return (
    <dialog
      ref={ref}
      className="cert-dialog"
      aria-label={`Sertifikat: ${title}`}
      onKeyDown={onKeyDown}
      onClick={(e) => e.target === e.currentTarget && ref.current.close()}
    >
      <figure>
        <img key={result.id} src={result.certificateUrl} alt={`Sertifikat: ${title}`} />
        <figcaption>
          <span>{title}</span>
          {many && (
            <span className="cert-dialog__count">
              {index + 1} / {items.length}
            </span>
          )}
        </figcaption>
      </figure>
      {many && (
        <>
          <button type="button" className="cert-dialog__nav cert-dialog__nav--prev" onClick={() => go(-1)} aria-label="Oldingi sertifikat">
            <ChevronLeft size={26} aria-hidden="true" />
          </button>
          <button type="button" className="cert-dialog__nav cert-dialog__nav--next" onClick={() => go(1)} aria-label="Keyingi sertifikat">
            <ChevronRight size={26} aria-hidden="true" />
          </button>
        </>
      )}
      <button type="button" className="cert-dialog__close" onClick={() => ref.current.close()} aria-label="Yopish">
        <X size={22} aria-hidden="true" />
      </button>
    </dialog>
  )
}

/**
 * Published results and certificates with short names only (TZ §4, §14): CEFR, IELTS,
 * national certificates and other achievements, with a filter by type when there is more
 * than one. Not rendered when there are none.
 */
export function Results({ results }) {
  const types = EXAM_TYPES.filter((t) => results.some((r) => typeOf(r) === t.value))
  const [type, setType] = useState('all')
  const list = type === 'all' ? results : results.filter((r) => typeOf(r) === type)
  const more = useShowMore(list, 6)
  const certificates = more.visible.filter((r) => r.certificateUrl)
  const [open, setOpen] = useState(null)
  const close = useCallback(() => setOpen(null), [setOpen])
  const count = results.filter((r) => r.certificateUrl).length

  return (
    <Section
      id="natijalar"
      tone="dark"
      head="split"
      eyebrow="Natijalar"
      title="Natijalar va sertifikatlar"
      lead={`O‘quvchilarimizning haqiqiy natijalari${count ? ` va ${count} ta sertifikat` : ''}: CEFR, IELTS, Milliy sertifikat va boshqa yutuqlar.`}
      className="results"
    >
      {types.length > 1 && (
        <div className="result-tabs" role="group" aria-label="Natija turi bo‘yicha">
          {[{ value: 'all', short: 'Barchasi' }, ...types].map((t) => (
            <button key={t.value} type="button" aria-pressed={type === t.value} onClick={() => setType(t.value)}>
              {t.short}
              <span>{t.value === 'all' ? results.length : results.filter((r) => typeOf(r) === t.value).length}</span>
            </button>
          ))}
        </div>
      )}
      <ul className="cards cards--3 result-list" id="result-list">
        {more.visible.map((r, i) => (
          <Result key={r.id} result={r} index={i} onOpen={(item) => setOpen(certificates.findIndex((c) => c.id === item.id))} />
        ))}
      </ul>
      <MoreButton more={more} label="Barcha natijalar" controls="result-list" />
      {open !== null && open >= 0 && certificates[open] && (
        <CertificateDialog items={certificates} index={open} onIndex={setOpen} onClose={close} />
      )}
    </Section>
  )
}
