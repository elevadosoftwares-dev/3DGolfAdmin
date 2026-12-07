import { describe, expect, it } from 'vitest'
import {
  couponDraft,
  couponDraftToBody,
  couponState,
  discountLabel,
  isRefundable,
  redemptionsLabel,
  refundDraftToBody,
} from './store'

const ctx = { timeZone: 'Europe/London', defaultCurrency: 'GBP' }

describe('couponState', () => {
  const base = {
    isActive: true,
    startsAt: null,
    endsAt: null,
    maxRedemptions: null,
    redemptions: 0,
  }
  const now = new Date('2026-06-15T12:00:00Z')
  it('reads the state in priority order', () => {
    expect(couponState(base, now)).toBe('active')
    expect(couponState({ ...base, isActive: false }, now)).toBe('inactive')
    expect(couponState({ ...base, endsAt: '2026-06-15T00:00:00Z' }, now)).toBe('expired')
    expect(couponState({ ...base, startsAt: '2026-07-01T00:00:00Z' }, now)).toBe('scheduled')
    expect(couponState({ ...base, maxRedemptions: 3, redemptions: 3 }, now)).toBe('used_up')
  })
})

describe('labels', () => {
  it('describes the discount and its use', () => {
    expect(discountLabel({ discountType: 'percent', percentOff: 20 })).toBe('20% off')
    expect(discountLabel({ discountType: 'amount', amountOffMinor: 1000, currency: 'GBP' })).toBe(
      '£10.00 off',
    )
    expect(redemptionsLabel({ redemptions: 3, maxRedemptions: 100 })).toBe('3 of 100 used')
    expect(redemptionsLabel({ redemptions: 0, maxRedemptions: null })).toBe('0 used')
  })
})

describe('couponDraftToBody', () => {
  const draft = { ...couponDraft(null, ctx), code: ' welcome20 ', percentOff: '20' }

  it('builds a full body with upper-case code and null for unused fields', () => {
    const { errors, body } = couponDraftToBody(draft, ctx)
    expect(errors).toEqual({})
    expect(body).toMatchObject({
      code: 'WELCOME20',
      discountType: 'percent',
      percentOff: 20,
      amountOffMinor: null,
      currency: null,
      courseIds: null,
      startsAt: null,
      endsAt: null,
      maxRedemptions: null,
      isActive: true,
    })
  })

  it('validates each field', () => {
    const { errors } = couponDraftToBody(
      {
        ...draft,
        code: 'no spaces',
        percentOff: '120',
        courses: 'some',
        maxRedemptions: '0',
        startsOn: '2026-07-10',
        endsOn: '2026-07-01',
      },
      ctx,
    )
    expect(Object.keys(errors).sort()).toEqual([
      'code',
      'courseIds',
      'endsAt',
      'maxRedemptions',
      'percentOff',
    ])
    expect(
      couponDraftToBody({ ...draft, discountType: 'amount', amount: '' }, ctx).errors,
    ).toHaveProperty('amountOffMinor')
  })

  it('stores the last day as the start of the next day, and reads it back', () => {
    const { body } = couponDraftToBody(
      {
        ...draft,
        discountType: 'amount',
        amount: '10.50',
        currency: 'GBP',
        startsOn: '2026-07-01',
        endsOn: '2026-07-31',
      },
      ctx,
    )
    expect(body.amountOffMinor).toBe(1050)
    expect(body.currency).toBe('GBP')
    expect(body.percentOff).toBeNull()
    expect(new Date(body.startsAt).toISOString()).toBe('2026-06-30T23:00:00.000Z')
    expect(new Date(body.endsAt).toISOString()).toBe('2026-07-31T23:00:00.000Z')
    const back = couponDraft({ ...body, id: 'x', courseIds: null, redemptions: 0 }, ctx)
    expect(back.startsOn).toBe('2026-07-01')
    expect(back.endsOn).toBe('2026-07-31')
    expect(back.amount).toBe('10.50')
  })
})

describe('refunds', () => {
  const order = {
    status: 'paid',
    paymentReference: 'pi_1',
    totalMinor: 5000,
    refundedMinor: 1000,
    currency: 'GBP',
  }

  it('knows what can still be refunded', () => {
    expect(isRefundable(order)).toBe(true)
    expect(isRefundable({ ...order, refundedMinor: 5000 })).toBe(false)
    expect(isRefundable({ ...order, paymentReference: null })).toBe(false)
    expect(isRefundable({ ...order, status: 'pending' })).toBe(false)
  })

  it('sends nothing for "everything left", a part amount otherwise', () => {
    expect(refundDraftToBody({ amount: '', reason: '' }, order)).toEqual({ error: null, body: {} })
    expect(refundDraftToBody({ amount: '40.00', reason: ' Asked ' }, order)).toEqual({
      error: null,
      body: { reason: 'Asked' },
    })
    expect(refundDraftToBody({ amount: '15', reason: '' }, order).body).toEqual({
      amountMinor: 1500,
    })
    expect(refundDraftToBody({ amount: '41', reason: '' }, order).error).toMatch(/at most £40.00/)
    expect(refundDraftToBody({ amount: 'abc', reason: '' }, order).error).toBeTruthy()
  })
})
