import { useState } from 'react'
import { Calculator, FileBadge } from 'lucide-react'
import { resultsApi, studentsApi } from '../../../services/adminApi.js'
import { getErrorMessage } from '../../../services/http.js'
import { useForm } from '../../../hooks/useForm.js'
import { useToast } from '../../../context/ToastContext.jsx'
import { Button, Checkbox, Field, ImageField, Input, Picker, Select, Textarea } from '../../ui/index.js'
import { todayIso } from '../../../utils/format.js'
import { CEFR_LEVELS, EXAM_TYPES, NATIONAL_GRADES, SKILLS, SUBJECT_SUGGESTIONS } from '../../../utils/labels.js'
import FormModal from './FormModal.jsx'

const SCORE_FIELDS = [...SKILLS.map((s) => s.key), 'overall']
/** Which parts of the form each result type uses. */
const SHAPE = {
  cefr: { skills: true, cefr: true, namePlaceholder: 'CEFR Multilevel', subjectLabel: 'Til', subjectPlaceholder: 'Masalan: Ingliz tili' },
  ielts: { skills: true, cefr: true, namePlaceholder: 'IELTS Academic', subjectLabel: null },
  milliy: { grade: true, subjectLabel: 'Fan', subjectRequired: true, subjectPlaceholder: 'Masalan: Matematika' },
  other: { nameRequired: true, nameLabel: 'Imtihon yoki yutuq nomi', namePlaceholder: 'Masalan: Matematika olimpiadasi, 1-o‘rin', subjectLabel: 'Fan', subjectPlaceholder: 'Ixtiyoriy' },
}

const scoreText = (v) => (v === null || v === undefined ? '' : String(v))
/** '6,5' → 6.5; '' → null; anything else is sent as is so the server explains the error. */
const toScore = (v) => {
  const text = String(v).trim().replace(',', '.')
  if (text === '') return null
  const n = Number(text)
  return Number.isFinite(n) ? n : text
}

/** CEFR, IELTS, national certificate or other: one switch at the top of the form. */
function TypeSwitch({ value, onChange }) {
  return (
    <fieldset className="type-switch">
      <legend>Imtihon turi</legend>
      <div>
        {EXAM_TYPES.map((t) => (
          <label key={t.value} className={value === t.value ? 'is-on' : undefined}>
            <input type="radio" name="exam-type" value={t.value} checked={value === t.value} onChange={() => onChange(t.value)} />
            {t.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/**
 * Add or edit an exam result (TZ §14): CEFR, IELTS, a national certificate (subject,
 * score, grade A+ … C) or another result such as an olympiad. `student` fixes the student
 * (from the profile). A certificate photo chosen while adding is uploaded right after the
 * result is saved; when editing it is saved at once (onChanged lets the list refresh).
 */
export default function ResultFormModal({ result, student: fixedStudent, onClose, onSaved, onChanged }) {
  const toast = useToast()
  const editing = Boolean(result?.id)
  const [certificateUrl, setCertificateUrl] = useState(result?.certificateUrl ?? null)
  const [pendingCertificate, setPendingCertificate] = useState(null)
  const [student, setStudent] = useState(
    fixedStudent ?? (result ? { id: result.studentId, fullName: result.studentName, phone: result.studentPhone } : null),
  )
  const form = useForm({
    examType: result?.examType ?? 'cefr',
    examName: result?.examName ?? '',
    subject: result?.subject ?? '',
    examDate: result?.examDate ?? todayIso(),
    ...Object.fromEntries(SCORE_FIELDS.map((k) => [k, scoreText(result?.[k])])),
    cefrLevel: result?.cefrLevel ?? '',
    grade: result?.grade ?? '',
    note: result?.note ?? '',
    isPublic: result?.isPublic ?? false,
  })
  const { values, set, errors } = form
  const shape = SHAPE[values.examType]

  const skills = SKILLS.map((s) => toScore(values[s.key])).filter((v) => typeof v === 'number')
  const average = shape.skills && skills.length === SKILLS.length ? Math.round((skills.reduce((a, b) => a + b, 0) / skills.length) * 10) / 10 : null

  const submit = form.handleSubmit(
    async (v) => {
      const s = SHAPE[v.examType]
      // Fields the chosen type does not use are cleared, so no stale values stay behind.
      const body = {
        studentId: student?.id ?? null,
        examType: v.examType,
        examName: v.examName,
        subject: s.subjectLabel ? v.subject : '',
        examDate: v.examDate,
        ...Object.fromEntries(SKILLS.map((k) => [k.key, s.skills ? toScore(v[k.key]) : null])),
        overall: toScore(v.overall),
        cefrLevel: s.cefr ? v.cefrLevel || null : null,
        grade: s.grade ? v.grade || null : null,
        note: v.note,
        isPublic: v.isPublic,
      }
      let saved = editing ? await resultsApi.update(result.id, body) : await resultsApi.create(body)
      if (!editing && pendingCertificate) {
        try {
          saved = await resultsApi.uploadCertificate(saved.id, pendingCertificate)
        } catch (err) {
          toast.error(`Natija qo‘shildi, lekin sertifikat yuklanmadi: ${getErrorMessage(err)} Uni tahrirlash oynasida qayta yuklang.`)
          onSaved(saved)
          return
        }
      }
      toast.success(editing ? 'Natija saqlandi.' : 'Natija qo‘shildi.')
      onSaved(saved)
    },
    { validate: () => ({ studentId: student ? undefined : 'O‘quvchini tanlang.' }) },
  )

  return (
    <FormModal
      title={editing ? 'Natijani tahrirlash' : 'Natija qo‘shish'}
      description={fixedStudent ? fixedStudent.fullName : undefined}
      size="lg"
      onClose={onClose}
      onSubmit={submit}
      submitting={form.submitting}
      error={form.error}
    >
      <TypeSwitch value={values.examType} onChange={(t) => set('examType', t)} />
      {errors.examType && <p className="ui-field__error">{errors.examType}</p>}
      {!fixedStudent && (
        <Field label="O‘quvchi" required error={errors.studentId}>
          <Picker
            value={student}
            onChange={(s) => {
              setStudent(s)
              form.setErrors((e) => ({ ...e, studentId: undefined }))
            }}
            load={(q, o) => studentsApi.options({ q }, o)}
            getLabel={(s) => s.fullName}
            renderOption={(s) => (<>{s.fullName}<span className="ui-sub">{s.phone}</span></>)}
          />
        </Field>
      )}

      <div className="ui-form-grid">
        {values.examType !== 'milliy' && (
          <Field label={shape.nameLabel ?? 'Imtihon nomi'} required={shape.nameRequired} error={errors.examName}>
            <Input {...form.field('examName')} maxLength={100} placeholder={shape.namePlaceholder} autoComplete="off" />
          </Field>
        )}
        {shape.subjectLabel && (
          <Field label={shape.subjectLabel} required={shape.subjectRequired} error={errors.subject}>
            <Input {...form.field('subject')} maxLength={80} list="result-subjects" placeholder={shape.subjectPlaceholder} autoComplete="off" />
          </Field>
        )}
        <Field label="Imtihon sanasi" required error={errors.examDate}>
          <Input type="date" {...form.field('examDate')} max={todayIso()} />
        </Field>
      </div>
      <datalist id="result-subjects">
        {SUBJECT_SUGGESTIONS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      {shape.skills ? (
        <>
          <fieldset className="score-grid">
            <legend>{values.examType === 'ielts' ? 'Ballar (band)' : 'Ballar'}</legend>
            {SKILLS.map((s) => (
              <Field key={s.key} label={s.label} error={errors[s.key]}>
                <Input {...form.field(s.key)} inputMode="decimal" maxLength={5} autoComplete="off" />
              </Field>
            ))}
            <Field label="Umumiy natija" error={errors.overall}>
              <Input {...form.field('overall')} inputMode="decimal" maxLength={5} autoComplete="off" />
            </Field>
          </fieldset>
          {average !== null && toScore(values.overall) !== average && (
            <p className="score-hint">
              <Button size="sm" variant="ghost" icon={Calculator} onClick={() => set('overall', String(average))}>
                O‘rtachasini qo‘yish: {average}
              </Button>
              <span className="ui-muted">IELTS’da umumiy ball 0,5 ga yaxlitlanadi — kerak bo‘lsa o‘zingiz to‘g‘rilang.</span>
            </p>
          )}
          <div className="ui-form-grid">
            <Field label="CEFR darajasi" error={errors.cefrLevel} hint={values.examType === 'ielts' ? 'Ixtiyoriy.' : undefined}>
              <Select {...form.field('cefrLevel')}>
                <option value="">Belgilanmagan</option>
                {CEFR_LEVELS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </Select>
            </Field>
          </div>
        </>
      ) : (
        <div className="ui-form-grid">
          <Field label="Ball" error={errors.overall} hint={values.examType === 'other' ? 'Ixtiyoriy.' : 'Ball yoki darajadan kamida bittasi.'}>
            <Input {...form.field('overall')} inputMode="decimal" maxLength={5} autoComplete="off" />
          </Field>
          {shape.grade && (
            <Field label="Daraja" error={errors.grade}>
              <Select {...form.field('grade')}>
                <option value="">Belgilanmagan</option>
                {NATIONAL_GRADES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </Select>
            </Field>
          )}
        </div>
      )}

      <Field label="Izoh" error={errors.note}>
        <Textarea {...form.field('note')} rows={2} maxLength={500} />
      </Field>
      <ImageField
        label="Sertifikat surati"
        hint={`Ixtiyoriy. Natija saytda ko‘rsatilsa, sertifikat ham chiqadi${editing ? '' : ' (natija saqlanganda yuklanadi)'}. Sertifikatda to‘liq ism bo‘ladi: o‘quvchi yoki ota-onasining roziligini oling.`}
        shape="wide"
        maxSize={1600}
        placeholder={FileBadge}
        value={editing ? certificateUrl : pendingCertificate}
        onUpload={async (image) => {
          if (!editing) return setPendingCertificate(image)
          setCertificateUrl((await resultsApi.uploadCertificate(result.id, image)).certificateUrl)
          onChanged?.()
          toast.success('Sertifikat surati yuklandi.')
        }}
        onRemove={async () => {
          if (!editing) return setPendingCertificate(null)
          setCertificateUrl((await resultsApi.removeCertificate(result.id)).certificateUrl)
          onChanged?.()
          toast.success('Sertifikat surati o‘chirildi.')
        }}
      />
      <Checkbox
        id="result-public"
        label="Saytda ko‘rsatish"
        hint="Saytda faqat ism va familiyaning bosh harfi chiqadi (masalan, “Aziza K.”). Avval o‘quvchi yoki ota-onasining roziligini oling."
        checked={values.isPublic}
        onChange={(v) => set('isPublic', v)}
      />
    </FormModal>
  )
}
