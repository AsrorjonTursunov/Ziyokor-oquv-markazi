import { Field, Input, MoneyInput, Select } from '../../ui/index.js'
import { DISCOUNT_TYPE } from '../../../utils/labels.js'
import { discountedFee, formatMoney } from '../../../utils/format.js'

/**
 * Monthly fee and individual discount of an enrollment, with the resulting amount.
 * `errorPrefix` maps nested API errors such as "enrollment.discountValue".
 */
export default function DiscountFields({ values, set, errors, errorPrefix = '' }) {
  const error = (name) => errors[`${errorPrefix}${name}`]
  const amount = discountedFee(values.monthlyFee, values.discountType, values.discountValue)
  return (
    <>
      <div className="ui-form-grid ui-form-grid--3">
        <Field label="Oylik to‘lov" required error={error('monthlyFee')} hint="Kurs narxi avtomatik qo‘yiladi">
          <MoneyInput value={values.monthlyFee} onChange={(v) => set('monthlyFee', v)} />
        </Field>
        <Field label="Chegirma" error={error('discountType')}>
          <Select
            value={values.discountType}
            onChange={(e) => {
              set('discountType', e.target.value)
              set('discountValue', '')
            }}
          >
            {Object.entries(DISCOUNT_TYPE).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        {values.discountType === 'percent' && (
          <Field label="Chegirma foizi" required error={error('discountValue')}>
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              value={values.discountValue}
              onChange={(e) => set('discountValue', e.target.value === '' ? '' : Number(e.target.value))}
            />
          </Field>
        )}
        {values.discountType === 'amount' && (
          <Field label="Chegirma summasi" required error={error('discountValue')}>
            <MoneyInput value={values.discountValue} onChange={(v) => set('discountValue', v)} />
          </Field>
        )}
      </div>
      <p className="ui-form-summary">
        Har oy hisoblanadi: <strong>{formatMoney(amount)}</strong>
      </p>
    </>
  )
}

