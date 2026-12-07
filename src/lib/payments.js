/**
 * Manual payments: labels, the payment form and its conversion to the API body.
 * @module lib/payments
 */
import { zonedStartOfDayISO } from './dates'
import { formatMoney, inputToMinor, minorToInput } from './content'

/** Must match the API's `SUPPORTED_CURRENCIES`. */
export const CURRENCIES = (import.meta.env.VITE_SUPPORTED_CURRENCIES || 'GBP,USD,EUR')
  .split(',')
  .map((c) => c.trim().toUpperCase())
  .filter(Boolean)

/** Methods staff can record (`online` payments come from orders paid through Stripe). */
export const PAYMENT_METHODS = /** @type {const} */ ({
  bank_transfer: 'Bank transfer',
  cash: 'Cash',
  card: 'Card (card machine)',
  cheque: 'Cheque',
  complimentary: 'Complimentary (free)',
  other: 'Other',
})
export const PAYMENT_METHOD_OPTIONS = Object.entries(PAYMENT_METHODS).map(([value, label]) => ({
  value,
  label,
}))

/** For filtering lists: every method, online included. */
export const PAYMENT_METHOD_FILTERS = [
  ...PAYMENT_METHOD_OPTIONS,
  { value: 'online', label: 'Online' },
]

/** @param {string} method */
export const methodLabel = (method) =>
  method === 'online' ? 'Online' : (PAYMENT_METHODS[method] ?? method)

export const PURPOSES = /** @type {const} */ ({ course: 'Course', retake_fee: 'Retake fee' })

/** Payment state of an enrolment, as returned in `enrolment.payment.status`. */
export const ENROLMENT_PAYMENT = /** @type {const} */ ({
  paid: 'Paid',
  free: 'Free',
  unpaid: 'Not paid',
})
export const ENROLMENT_PAYMENT_FILTERS = Object.entries(ENROLMENT_PAYMENT).map(
  ([value, label]) => ({ value, label }),
)

export const PAYMENT_FILTERS = {
  purpose: [
    { value: 'course', label: 'Course' },
    { value: 'retake_fee', label: 'Retake fee' },
  ],
  status: [
    { value: 'paid', label: 'Paid' },
    { value: 'voided', label: 'Voided' },
  ],
  sort: [
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'amount', label: 'Largest amount' },
  ],
}

/**
 * Short text for an enrolment's payment summary, e.g. "Paid £49.00".
 * @param {{ status: string, totalMinor: number, currency: string | null } | null | undefined} p
 */
export function enrolmentPaymentText(p) {
  if (!p) return ''
  if (p.status === 'paid' && p.currency) return `Paid ${formatMoney(p.totalMinor, p.currency)}`
  return ENROLMENT_PAYMENT[p.status] ?? p.status
}

/**
 * @typedef {object} PaymentDraft
 * @property {string} method
 * @property {string} amount text of the amount input, e.g. "49.00"
 * @property {string} currency
 * @property {string} reference
 * @property {string} note
 * @property {string} paidOn `YYYY-MM-DD`; today means "now"
 */

/**
 * A new payment form, pre-filled with a price when one is known.
 * @param {{ amountMinor: number, currency: string } | null | undefined} price
 * @param {string} today `YYYY-MM-DD`
 * @param {string} defaultCurrency
 * @returns {PaymentDraft}
 */
export function newPaymentDraft(price, today, defaultCurrency = 'GBP') {
  return {
    method: 'bank_transfer',
    amount: price ? minorToInput(price.amountMinor, price.currency) : '',
    currency: price?.currency ?? defaultCurrency,
    reference: '',
    note: '',
    paidOn: today,
  }
}

/**
 * The price of a course in a currency, or its first price.
 * @param {{ prices?: { amountMinor: number, currency: string }[] } | null | undefined} course
 * @param {string} [currency]
 */
export function coursePrice(course, currency) {
  const prices = course?.prices ?? []
  return prices.find((p) => p.currency === currency) ?? prices[0] ?? null
}

/**
 * Checks a payment form and builds the money fields of the API body.
 * A day before today is sent as midday of that day in `timeZone`; today is left out (= now).
 * @param {PaymentDraft} d
 * @param {{ today: string, timeZone: string }} context
 * @returns {{ errors: Record<string, string>, body: object | null }}
 */
export function paymentDraftToBody(d, { today, timeZone }) {
  const errors = {}
  const free = d.method === 'complimentary'
  const amountMinor = free ? 0 : inputToMinor(d.amount, d.currency)
  if (!free) {
    if (d.amount.trim() === '' || amountMinor === null)
      errors.amountMinor = 'Enter the amount received, e.g. 49.00'
    else if (amountMinor === 0) errors.amountMinor = 'Enter more than 0, or choose Complimentary'
  }
  if (!d.paidOn) errors.paidAt = 'Choose the day the money was received'
  else if (d.paidOn > today) errors.paidAt = 'The payment date can’t be in the future'
  if (Object.keys(errors).length) return { errors, body: null }

  const body = { amountMinor, currency: d.currency, method: d.method }
  if (d.reference.trim()) body.reference = d.reference.trim()
  if (d.note.trim()) body.note = d.note.trim()
  if (d.paidOn < today) {
    const start = zonedStartOfDayISO(d.paidOn, timeZone)
    body.paidAt = new Date(new Date(start).getTime() + 12 * 3600 * 1000).toISOString()
  }
  return { errors, body }
}

/**
 * API field names (also with a `payment.` prefix from the enrol call) → form field names.
 * @param {string} field
 */
export function paymentFieldName(field) {
  return field.replace(/^payment\./, '')
}
