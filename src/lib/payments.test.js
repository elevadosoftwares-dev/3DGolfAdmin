import { describe, expect, it } from 'vitest'
import {
  coursePrice,
  enrolmentPaymentText,
  methodLabel,
  newPaymentDraft,
  paymentDraftToBody,
  paymentFieldName,
} from './payments'

const ctx = { today: '2026-11-25', timeZone: 'UTC' }
const draft = (over = {}) => ({ ...newPaymentDraft(null, '2026-11-25'), amount: '49.00', ...over })

describe('payment form', () => {
  it('pre-fills from a price', () => {
    const d = newPaymentDraft({ amountMinor: 49900, currency: 'USD' }, '2026-11-25')
    expect(d).toMatchObject({
      amount: '499.00',
      currency: 'USD',
      method: 'bank_transfer',
      paidOn: '2026-11-25',
    })
    expect(newPaymentDraft(null, '2026-11-25', 'EUR')).toMatchObject({
      amount: '',
      currency: 'EUR',
    })
  })

  it('picks the course price in a currency', () => {
    const course = {
      prices: [
        { currency: 'GBP', amountMinor: 100 },
        { currency: 'USD', amountMinor: 200 },
      ],
    }
    expect(coursePrice(course, 'USD').amountMinor).toBe(200)
    expect(coursePrice(course, 'EUR').currency).toBe('GBP')
    expect(coursePrice({ prices: [] })).toBeNull()
  })

  it('builds the body; today means now', () => {
    const { errors, body } = paymentDraftToBody(draft({ reference: ' BT-1 ', note: '' }), ctx)
    expect(errors).toEqual({})
    expect(body).toEqual({
      amountMinor: 4900,
      currency: 'GBP',
      method: 'bank_transfer',
      reference: 'BT-1',
    })
  })

  it('sends an earlier day as midday in the time zone', () => {
    const { body } = paymentDraftToBody(draft({ paidOn: '2026-11-20' }), {
      ...ctx,
      timeZone: 'Asia/Kolkata',
    })
    expect(body.paidAt).toBe('2026-11-20T06:30:00.000Z')
  })

  it('complimentary is free whatever the amount box says', () => {
    const { body } = paymentDraftToBody(draft({ method: 'complimentary', amount: '12' }), ctx)
    expect(body.amountMinor).toBe(0)
  })

  it('rejects bad amounts and future dates', () => {
    expect(paymentDraftToBody(draft({ amount: '' }), ctx).errors.amountMinor).toMatch(/amount/)
    expect(paymentDraftToBody(draft({ amount: '4.999' }), ctx).errors.amountMinor).toBeTruthy()
    expect(paymentDraftToBody(draft({ amount: '0' }), ctx).errors.amountMinor).toMatch(
      /Complimentary/,
    )
    expect(paymentDraftToBody(draft({ paidOn: '2026-11-26' }), ctx).errors.paidAt).toMatch(/future/)
    expect(paymentDraftToBody(draft({ paidOn: '' }), ctx).body).toBeNull()
  })

  it('labels', () => {
    expect(methodLabel('bank_transfer')).toBe('Bank transfer')
    expect(methodLabel('online')).toBe('Online')
    expect(enrolmentPaymentText({ status: 'paid', totalMinor: 4900, currency: 'GBP' })).toMatch(
      /^Paid .*49\.00/,
    )
    expect(enrolmentPaymentText({ status: 'unpaid', totalMinor: 0, currency: null })).toBe(
      'Not paid',
    )
    expect(enrolmentPaymentText({ status: 'free', totalMinor: 0, currency: 'GBP' })).toBe('Free')
    expect(paymentFieldName('payment.amountMinor')).toBe('amountMinor')
  })
})
