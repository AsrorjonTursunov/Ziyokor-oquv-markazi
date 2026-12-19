import { useState } from 'react'
import { Calculator, FileBadge } from 'lucide-react'
import { resultsApi, studentsApi } from '../../../services/adminApi.js'
import { useForm } from '../../../hooks/useForm.js'
import { useToast } from '../../../context/ToastContext.jsx'
import { Button, Checkbox, Field, ImageField, Input, Picker, Select, Textarea } from '../../ui/index.js'
import { todayIso } from '../../../utils/format.js'
import { CEFR_LEVELS, SKILLS } from '../../../utils/labels.js'
import FormModal from './FormModal.jsx'

const SCORE_FIELDS = [...SKILLS.map((s) => s.key), 'overall']

const scoreText = (v) => (v === null || v === undefined ? '' : String(v))
/** '6,5' → 6.5; '' → null; anything else is sent as is so the server explains the error. */
const toScore = (v) => {
  const text = String(v).trim().replace(',', '.')
  if (text === '') return null
  const n = Number(text)
  return Number.isFinite(n) ? n : text
}

/**
 * Add or edit an exam result (TZ §14). `student` fixes the student (from the profile).
 * The certificate photo is saved at once (onChanged lets the list refresh), so it can
 * only be added to a result that already exists.
 */
export default function ResultFormModal({ result, student: fixedStudent, onClose, onSaved, onChanged }) {
  const toast = useToast()
  const editing = Boolean(result?.id)
  const [certificateUrl, setCertificateUrl] = useState(result?.certificateUrl ?? null)
  const [student, setStudent] = useState(
    fixedStudent ?? (result ? { id: result.studentId, fullName: result.studentName, phone: result.studentPhone } : null),
  )
  const form = useForm({
    examName: result?.examName ?? '',
    examDate: result?.examDate ?? todayIso(),
    ...Object.fromEntries(SCORE_FIELDS.map((k) => [k, scoreText(result?.[k])])),
    cefrLevel: result?.cefrLevel ?? '',
    note: result?.note ?? '',
    isPublic: result?.isPublic ?? false,
  })
  const { values, set, errors } = form

  const skills = SKILLS.map((s) => toScore(values[s.key])).filter((v) => typeof v === 'number')
  const average = skills.length === SKILLS.length ? Math.round((skills.reduce((a, b) => a + b, 0) / skills.length) * 10) / 10 : null

  const submit = form.handleSubmit(
    async (v) => {
      const body = {
        studentId: student?.id ?? null,
        examName: v.examName,
        examDate: v.examDate,
        ...Object.fromEntries(SCORE_FIELDS.map((k) => [k, toScore(v[k])])),
        cefrLevel: v.cefrLevel || null,
        note: v.note,
        isPublic: v.isPublic,
      }
      const saved = editing ? await resultsApi.update(result.id, body) : await resultsApi.create(body)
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
        <Field label="Imtihon nomi" error={errors.examName} hint="Masalan: CEFR Multilevel, IELTS, ichki imtihon">
          <Input {...form.field('examName')} maxLength={100} list="exam-names" autoComplete="off" />
        </Field>
        <Field label="Imtihon sanasi" required error={errors.examDate}>
          <Input type="date" {...form.field('examDate')} max={todayIso()} />
        </Field>
      </div>
      <datalist id="exam-names">
        <option value="CEFR Multilevel" />
        <option value="IELTS" />
        <option value="Ichki imtihon" />
      </datalist>

      <fieldset className="score-grid">
        <legend>Ballar</legend>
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
        <Field label="CEFR darajasi" error={errors.cefrLevel}>
          <Select {...form.field('cefrLevel')}>
            <option value="">Belgilanmagan</option>
            {CEFR_LEVELS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Izoh" error={errors.note}>
        <Textarea {...form.field('note')} rows={2} maxLength={500} />
      </Field>
      {editing ? (
        <ImageField
          label="Sertifikat surati"
          hint="Ixtiyoriy. Natija saytda ko‘rsatilsa, sertifikat ham chiqadi. Sertifikatda to‘liq ism bo‘ladi: o‘quvchi yoki ota-onasining roziligini oling."
          shape="wide"
          maxSize={1600}
          placeholder={FileBadge}
          value={certificateUrl}
          onUpload={async (image) => {
            setCertificateUrl((await resultsApi.uploadCertificate(result.id, image)).certificateUrl)
            onChanged?.()
            toast.success('Sertifikat surati yuklandi.')
          }}
          onRemove={async () => {
            setCertificateUrl((await resultsApi.removeCertificate(result.id)).certificateUrl)
            onChanged?.()
            toast.success('Sertifikat surati o‘chirildi.')
          }}
        />
      ) : (
        <p className="ui-muted">Sertifikat suratini natija saqlangandan keyin, uni tahrirlash oynasida yuklash mumkin.</p>
      )}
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
