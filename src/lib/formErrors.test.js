import { AxiosError } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import { handleFormError, mapApiError } from './formErrors'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))
const { toast } = await import('sonner')

/** An axios error carrying the backend's error body. */
function axiosError(status, error) {
  return new AxiosError('fail', 'ERR_BAD_REQUEST', {}, null, {
    status,
    data: { error },
    headers: {},
    config: {},
    statusText: '',
  })
}

const validation = axiosError(400, {
  code: 'VALIDATION_ERROR',
  message: 'Invalid request',
  details: [
    { location: 'body', field: 'email', message: 'Invalid email address' },
    { location: 'body', field: 'phone', message: 'Too long' },
    { location: 'body', field: 'phone', message: 'Second phone error' },
  ],
})

describe('mapApiError', () => {
  it('maps VALIDATION_ERROR details onto known fields, first message per field', () => {
    const result = mapApiError(validation, { fields: ['email', 'phone'] })
    expect(result.fieldErrors).toEqual([
      { field: 'email', message: 'Invalid email address' },
      { field: 'phone', message: 'Too long' },
    ])
    expect(result.formMessage).toBeNull()
  })

  it('sends details for unknown fields to the form message', () => {
    const result = mapApiError(validation, { fields: ['email'] })
    expect(result.fieldErrors).toEqual([{ field: 'email', message: 'Invalid email address' }])
    expect(result.formMessage).toContain('phone: Too long')
  })

  it('supports API → form field aliases', () => {
    const result = mapApiError(validation, {
      fields: ['emailAddress', 'phone'],
      fieldAliases: { email: 'emailAddress' },
    })
    expect(result.fieldErrors[0]).toEqual({
      field: 'emailAddress',
      message: 'Invalid email address',
    })
  })

  it('maps specific codes to a field (EMAIL_TAKEN → email)', () => {
    const error = axiosError(409, {
      code: 'EMAIL_TAKEN',
      message: 'An account with this email already exists',
    })
    const result = mapApiError(error, { fields: ['email'], codeFields: { EMAIL_TAKEN: 'email' } })
    expect(result.fieldErrors).toEqual([
      { field: 'email', message: 'An account with this email already exists' },
    ])
    expect(result.formMessage).toBeNull()
  })

  it('uses the API message for other codes', () => {
    const error = axiosError(403, { code: 'FORBIDDEN', message: 'You do not have permission' })
    expect(mapApiError(error, { fields: ['email'] })).toMatchObject({
      fieldErrors: [],
      formMessage: 'You do not have permission',
    })
  })

  it('handles network errors', () => {
    const result = mapApiError(new AxiosError('Network Error', 'ERR_NETWORK'))
    expect(result.error.code).toBe('NETWORK_ERROR')
    expect(result.formMessage).toMatch(/could not reach the server/i)
  })
})

describe('handleFormError', () => {
  beforeEach(() => vi.mocked(toast.error).mockClear())

  it('calls setError for field errors and focuses the first', () => {
    const setError = vi.fn()
    handleFormError(validation, { setError, fields: ['email', 'phone'] })
    expect(setError).toHaveBeenCalledWith(
      'email',
      { type: 'server', message: 'Invalid email address' },
      { shouldFocus: true },
    )
    expect(setError).toHaveBeenCalledWith(
      'phone',
      { type: 'server', message: 'Too long' },
      { shouldFocus: false },
    )
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('toasts other errors', () => {
    handleFormError(axiosError(429, { code: 'RATE_LIMITED', message: 'Too many requests.' }), {
      setError: vi.fn(),
    })
    expect(toast.error).toHaveBeenCalledWith('Too many requests.')
  })

  it('does not toast errors that already ended the session', () => {
    const error = new ApiError({ status: 401, code: 'SESSION_EXPIRED', message: 'Session ended' })
    error.sessionEnded = true
    handleFormError(error, { setError: vi.fn() })
    expect(toast.error).not.toHaveBeenCalled()
  })
})
