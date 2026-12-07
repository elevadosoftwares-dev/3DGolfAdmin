/**
 * Online store (orders paid through Stripe, coupons): labels, coupon form ↔ API body, refunds.
 * @module lib/store
 */
import { zonedStartOfDayISO } from './dates'
import { formatMoney, inputToMinor, minorToInput } from './content'

export const ORDER_STATUSES = /** @type {const} */ ({
  pending: 'Awaiting payment',
  processing: 'Processing',
  paid: 'Paid',
  failed: 'Failed',
  expired: 'Abandoned',
  partially_refunded: 'Partly refunded',
  refunded: 'Refunded',
})

export const ORDER_STATUS_OPTIONS = Object.entries(ORDER_STATUSES).map(([value, label]) => ({
  value,
  label,
}))

/** What each order status means, for the detail page. */
export const ORDER_STATUS_HELP = {
  pending: 'The student opened the payment page but hasn’t paid yet.',
  processing: 'Paid with a method that takes time to confirm (e.g. a bank debit).',
  paid: 'Paid. The student was enrolled in every course in the order.',
  failed: 'The payment could not be started or was declined.',
  expired: 'The student left the payment page without paying.',
  partially_refunded: 'Part of the payment was refunded. The student keeps access.',
  refunded:
    'Fully refunded. The payments are voided; the student keeps access until you revoke it.',
}

/** @param {string} status */
export const orderStatusLabel = (status) => ORDER_STATUSES[status] ?? status

/** Orders paid online that still have money to refund. */
export const isRefundable = (order) =>
  ['paid', 'partially_refunded'].includes(order.status) &&
  Boolean(order.paymentReference) &&
  refundableMinor(order) > 0

/** @param {{ totalMinor: number, refundedMinor: number }} order */
export const refundableMinor = (order) => Math.max(0, order.totalMinor - order.refundedMinor)

/**
 * Checks the refund form. Empty or the full remaining amount = refund everything left.
 * @param {{ amount: string, reason: string }} draft
 * @param {{ totalMinor: number, refundedMinor: number, currency: string }} order
 * @returns {{ error: string | null, body: { amountMinor?: number, reason?: string } | null }}
 */
export function refundDraftToBody(draft, order) {
  const left = refundableMinor(order)
  const body = {}
  if (draft.reason.trim()) body.reason = draft.reason.trim()
  if (draft.amount.trim() === '') return { error: null, body }
  const amountMinor = inputToMinor(draft.amount, order.currency)
  if (amountMinor === null || amountMinor <= 0)
    return { error: 'Enter an amount, e.g. 10.00', body: null }
  if (amountMinor > left)
    return {
      error: `You can refund at most ${formatMoney(left, order.currency)}`,
      body: null,
    }
  if (amountMinor < left) body.amountMinor = amountMinor
  return { error: null, body }
}

// ---------------------------------------------------------------------------
// Coupons
// ---------------------------------------------------------------------------

export const COUPON_CODE_PATTERN = /^[A-Z0-9_-]{3,40}$/

export const COUPON_STATES = /** @type {const} */ ({
  active: 'Active',
  scheduled: 'Starts later',
  expired: 'Ended',
  used_up: 'Used up',
  inactive: 'Off',
})

/**
 * Whether a coupon can be used right now, and if not, why.
 * @param {import('@/api/types').Coupon} c
 * @param {Date} [now]
 * @returns {keyof typeof COUPON_STATES}
 */
export function couponState(c, now = new Date()) {
  if (!c.isActive) return 'inactive'
  if (c.endsAt && now >= new Date(c.endsAt)) return 'expired'
  if (c.maxRedemptions && (c.redemptions ?? 0) >= c.maxRedemptions) return 'used_up'
  if (c.startsAt && now < new Date(c.startsAt)) return 'scheduled'
  return 'active'
}

/** "20% off" or "£10.00 off". */
export function discountLabel(c) {
  if (c.discountType === 'percent') return `${c.percentOff}% off`
  return `${formatMoney(c.amountOffMinor ?? 0, c.currency ?? 'GBP')} off`
}

/** "3 of 100 used", "3 used". */
export function redemptionsLabel(c) {
  const used = c.redemptions ?? 0
  return c.maxRedemptions ? `${used} of ${c.maxRedemptions} used` : `${used} used`
}

/**
 * @typedef {object} CouponDraft
 * @property {string} code
 * @property {string} description
 * @property {'percent' | 'amount'} discountType
 * @property {string} percentOff
 * @property {string} amount text of the amount input, e.g. "10.00"
 * @property {string} currency
 * @property {'all' | 'some'} courses
 * @property {string[]} courseIds
 * @property {boolean} newCustomersOnly
 * @property {string} startsOn `YYYY-MM-DD` or ''
 * @property {string} endsOn `YYYY-MM-DD` or '' (the last day it works, inclusive)
 * @property {string} maxRedemptions
 * @property {boolean} isActive
 */

/** `YYYY-MM-DD` of an instant in a time zone. */
function dayInZone(iso, timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(iso))
}

/** The day before `ymd`. */
function previousDay(ymd) {
  const d = new Date(`${ymd}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

/**
 * A coupon form: empty, or filled from an existing coupon.
 * Dates are whole days in the admin's time zone; `endsAt` is stored as the start of the day after.
 * @param {import('@/api/types').Coupon | null} coupon
 * @param {{ timeZone: string, defaultCurrency: string }} context
 * @returns {CouponDraft}
 */
export function couponDraft(coupon, { timeZone, defaultCurrency }) {
  if (!coupon) {
    return {
      code: '',
      description: '',
      discountType: 'percent',
      percentOff: '',
      amount: '',
      currency: defaultCurrency,
      courses: 'all',
      courseIds: [],
      newCustomersOnly: false,
      startsOn: '',
      endsOn: '',
      maxRedemptions: '',
      isActive: true,
    }
  }
  return {
    code: coupon.code,
    description: coupon.description ?? '',
    discountType: coupon.discountType,
    percentOff: coupon.percentOff ? String(coupon.percentOff) : '',
    amount:
      coupon.amountOffMinor != null && coupon.currency
        ? minorToInput(coupon.amountOffMinor, coupon.currency)
        : '',
    currency: coupon.currency ?? defaultCurrency,
    courses: coupon.courseIds?.length ? 'some' : 'all',
    courseIds: coupon.courseIds ?? [],
    newCustomersOnly: coupon.newCustomersOnly,
    startsOn: coupon.startsAt ? dayInZone(coupon.startsAt, timeZone) : '',
    endsOn: coupon.endsAt ? previousDay(dayInZone(coupon.endsAt, timeZone)) : '',
    maxRedemptions: coupon.maxRedemptions ? String(coupon.maxRedemptions) : '',
    isActive: coupon.isActive,
  }
}

/**
 * Checks a coupon form and builds the API body (every field, so an edit replaces them all).
 * @param {CouponDraft} d
 * @param {{ timeZone: string }} context
 * @returns {{ errors: Record<string, string>, body: object | null }}
 */
export function couponDraftToBody(d, { timeZone }) {
  const errors = {}
  const code = d.code.trim().toUpperCase()
  if (!code) errors.code = 'Enter a code, e.g. WELCOME20'
  else if (!COUPON_CODE_PATTERN.test(code))
    errors.code = 'Use 3–40 letters, numbers, - or _ (no spaces)'

  let percentOff = null
  let amountOffMinor = null
  if (d.discountType === 'percent') {
    percentOff = /^\d+$/.test(d.percentOff.trim()) ? Number(d.percentOff.trim()) : NaN
    if (!(percentOff >= 1 && percentOff <= 100))
      errors.percentOff = 'Enter a whole number from 1 to 100'
  } else {
    amountOffMinor = inputToMinor(d.amount, d.currency)
    if (d.amount.trim() === '' || amountOffMinor === null || amountOffMinor <= 0)
      errors.amountOffMinor = 'Enter the discount, e.g. 10.00'
  }

  if (d.courses === 'some' && d.courseIds.length === 0)
    errors.courseIds = 'Choose at least one course, or apply it to every course'

  let maxRedemptions = null
  if (d.maxRedemptions.trim() !== '') {
    maxRedemptions = /^\d+$/.test(d.maxRedemptions.trim()) ? Number(d.maxRedemptions.trim()) : 0
    if (maxRedemptions < 1)
      errors.maxRedemptions = 'Enter a whole number, or leave empty for no limit'
  }

  if (d.startsOn && d.endsOn && d.endsOn < d.startsOn)
    errors.endsAt = 'The last day must be on or after the first day'

  if (Object.keys(errors).length) return { errors, body: null }
  return {
    errors,
    body: {
      code,
      description: d.description.trim() || null,
      discountType: d.discountType,
      percentOff,
      amountOffMinor,
      currency: d.discountType === 'amount' ? d.currency : null,
      courseIds: d.courses === 'some' ? d.courseIds : null,
      newCustomersOnly: d.newCustomersOnly,
      startsAt: d.startsOn ? zonedStartOfDayISO(d.startsOn, timeZone) : null,
      endsAt: d.endsOn ? zonedStartOfDayISO(d.endsOn, timeZone, 1) : null,
      maxRedemptions,
      isActive: d.isActive,
    },
  }
}
