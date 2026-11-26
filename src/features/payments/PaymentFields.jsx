import { FormField } from '@/components/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { CURRENCIES, PAYMENT_METHOD_OPTIONS } from '@/lib/payments'

/**
 * The money fields of a payment: method, amount and currency, date received, reference, note.
 * @param {object} props
 * @param {string} props.idPrefix
 * @param {import('@/lib/payments').PaymentDraft} props.value
 * @param {(patch: Partial<import('@/lib/payments').PaymentDraft>) => void} props.onChange
 * @param {Record<string, string>} props.errors keyed by API field (`amountMinor`, `paidAt`, …)
 * @param {string} props.today `YYYY-MM-DD` in the admin's time zone
 * @param {boolean} [props.disabled]
 */
export function PaymentFields({ idPrefix, value, onChange, errors, today, disabled }) {
  const id = (name) => `${idPrefix}-${name}`
  const free = value.method === 'complimentary'
  const currencies = CURRENCIES.includes(value.currency)
    ? CURRENCIES
    : [value.currency, ...CURRENCIES]

  return (
    <div className="grid gap-4">
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField id={id('method')} label="How they paid" error={errors.method}>
          <Select
            value={value.method}
            onValueChange={(method) => onChange({ method })}
            disabled={disabled}
          >
            <SelectTrigger id={id('method')} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_METHOD_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id={id('paidOn')} label="Received on" error={errors.paidAt}>
          <Input
            type="date"
            max={today}
            value={value.paidOn}
            onChange={(e) => onChange({ paidOn: e.target.value })}
            disabled={disabled}
          />
        </FormField>
      </div>
      {free ? (
        <p className="rounded-md bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
          A free place: recorded with amount 0 so it shows as “Free”, not “Not paid”.
        </p>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] items-start gap-4">
          <FormField id={id('amount')} label="Amount" error={errors.amountMinor}>
            <Input
              inputMode="decimal"
              autoComplete="off"
              placeholder="e.g. 49.00"
              value={value.amount}
              onChange={(e) => onChange({ amount: e.target.value })}
              disabled={disabled}
            />
          </FormField>
          <FormField id={id('currency')} label="Currency" error={errors.currency}>
            <Select
              value={value.currency}
              onValueChange={(currency) => onChange({ currency })}
              disabled={disabled}
            >
              <SelectTrigger id={id('currency')} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {currencies.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>
      )}
      <FormField
        id={id('reference')}
        label="Reference"
        optional
        error={errors.reference}
        description="Bank reference, receipt or invoice number."
      >
        <Input
          maxLength={200}
          autoComplete="off"
          value={value.reference}
          onChange={(e) => onChange({ reference: e.target.value })}
          disabled={disabled}
        />
      </FormField>
      <FormField id={id('note')} label="Payment note" optional error={errors.note}>
        <Textarea
          rows={2}
          maxLength={500}
          value={value.note}
          onChange={(e) => onChange({ note: e.target.value })}
          disabled={disabled}
        />
      </FormField>
    </div>
  )
}
