import { useMemo } from 'react'
import { Field, Input, Select } from '../../ui/index.js'
import { formatMoney, formatSchedule } from '../../../utils/format.js'
import { isOpenGroup, suggestedJoinDate } from './enrollmentHelpers.js'
import DiscountFields from './DiscountFields.jsx'

/**
 * Course → group → join date → monthly fee and discount. Choosing a group fills
 * in its course price, which the administrator can change for this student.
 * `groups` are the options from groupsApi.options().
 */
export default function EnrollmentFields({ values, set, errors, errorPrefix = '', groups = [], loading = false, excludeGroupIds = [] }) {
  const error = (name) => errors[`${errorPrefix}${name}`]
  const courses = useMemo(() => {
    const map = new Map()
    for (const g of groups) if (isOpenGroup(g)) map.set(g.courseId, g.courseName)
    return [...map].map(([id, name]) => ({ id, name }))
  }, [groups])
  const available = groups.filter(
    (g) => isOpenGroup(g) && !excludeGroupIds.includes(g.id) && (values.courseId === '' || g.courseId === Number(values.courseId)),
  )

  const chooseGroup = (groupId) => {
    const group = groups.find((g) => g.id === Number(groupId))
    set('groupId', groupId)
    if (group) {
      set('courseId', String(group.courseId))
      set('monthlyFee', group.coursePrice)
      set('joinedDate', suggestedJoinDate(group))
    }
  }

  return (
    <>
      <div className="ui-form-grid">
        <Field label="Kurs" error={error('courseId')}>
          <Select
            value={values.courseId}
            disabled={loading}
            onChange={(e) => {
              set('courseId', e.target.value)
              set('groupId', '')
            }}
          >
            <option value="">{loading ? 'Yuklanmoqda…' : 'Barcha kurslar'}</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Guruh"
          required
          error={error('groupId')}
          hint={!loading && available.length === 0 ? 'Bo‘sh o‘rni bor faol guruh yo‘q. Avval guruh yarating.' : undefined}
        >
          <Select value={values.groupId} disabled={loading} onChange={(e) => chooseGroup(e.target.value)}>
            <option value="">Guruhni tanlang</option>
            {available.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} · {formatSchedule(g.lessonDays, g.startTime, g.endTime)}
                {g.capacity ? ` · ${g.studentCount}/${g.capacity}` : ''} · {formatMoney(g.coursePrice)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Guruhga qo‘shilgan sana" required error={error('joinedDate')} hint="Shu oy uchun to‘lov to‘liq hisoblanadi">
          <Input type="date" value={values.joinedDate} onChange={(e) => set('joinedDate', e.target.value)} />
        </Field>
      </div>
      <DiscountFields values={values} set={set} errors={errors} errorPrefix={errorPrefix} />
    </>
  )
}
