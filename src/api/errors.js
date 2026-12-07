/**
 * API error normalisation. Every backend error has the shape
 * `{ error: { code, message, details? } }`. Switch on `code`, never on `message`.
 * @module api/errors
 */

/**
 * @typedef {object} ErrorDetail
 * @property {string} [location] e.g. `body`, `query`
 * @property {string} field
 * @property {string} message
 */

export const ErrorCodes = Object.freeze({
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  INVALID_TOKEN: 'INVALID_TOKEN',
  ACCOUNT_INACTIVE: 'ACCOUNT_INACTIVE',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  RATE_LIMITED: 'RATE_LIMITED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  INCORRECT_PASSWORD: 'INCORRECT_PASSWORD',
  SAME_EMAIL: 'SAME_EMAIL',
  PUBLISH_BLOCKED: 'PUBLISH_BLOCKED',
  ASSET_IN_USE: 'ASSET_IN_USE',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  MEDIA_LINK_EXPIRED: 'MEDIA_LINK_EXPIRED',
  ALREADY_ENROLLED: 'ALREADY_ENROLLED',
  NOT_A_STUDENT: 'NOT_A_STUDENT',
  COURSE_NOT_PUBLISHED: 'COURSE_NOT_PUBLISHED',
  COURSE_ARCHIVED: 'COURSE_ARCHIVED',
  NO_EXPIRY: 'NO_EXPIRY',
  ENROLMENT_REVOKED: 'ENROLMENT_REVOKED',
  ALREADY_REVOKED: 'ALREADY_REVOKED',
  NOT_REVOKED: 'NOT_REVOKED',
  QUESTION_IN_USE: 'QUESTION_IN_USE',
  BANK_IN_USE: 'BANK_IN_USE',
  INVALID_OPTIONS: 'INVALID_OPTIONS',
  ORDER_MISMATCH: 'ORDER_MISMATCH',
  NO_QUESTIONS: 'NO_QUESTIONS',
  NOT_ENOUGH_QUESTIONS: 'NOT_ENOUGH_QUESTIONS',
  ASSESSMENT_HAS_ATTEMPTS: 'ASSESSMENT_HAS_ATTEMPTS',
  ASSESSMENT_ARCHIVED: 'ASSESSMENT_ARCHIVED',
  MODULE_NOT_FOUND: 'MODULE_NOT_FOUND',
  GRADING_INCOMPLETE: 'GRADING_INCOMPLETE',
  GRANT_EXISTS: 'GRANT_EXISTS',
  NOT_ENROLLED: 'NOT_ENROLLED',
  ALREADY_RELEASED: 'ALREADY_RELEASED',
  ENROLMENT_NOT_FOUND: 'ENROLMENT_NOT_FOUND',
  ASSESSMENT_NOT_FOUND: 'ASSESSMENT_NOT_FOUND',
  NO_RETAKE_FEE: 'NO_RETAKE_FEE',
  ALREADY_VOIDED: 'ALREADY_VOIDED',
  PAYMENT_USED: 'PAYMENT_USED',
  PAID_ONLINE: 'PAID_ONLINE',
  NOT_REFUNDABLE: 'NOT_REFUNDABLE',
  PAYMENTS_NOT_CONFIGURED: 'PAYMENTS_NOT_CONFIGURED',
  COUPON_CODE_TAKEN: 'COUPON_CODE_TAKEN',
  COUPON_USED: 'COUPON_USED',
  CERTIFICATES_OFF: 'CERTIFICATES_OFF',
  CERTIFICATE_EXISTS: 'CERTIFICATE_EXISTS',
  NOT_ELIGIBLE: 'NOT_ELIGIBLE',
  NOT_CURRENT: 'NOT_CURRENT',
  NO_TEMPLATE: 'NO_TEMPLATE',
  TEMPLATE_REQUIRED: 'TEMPLATE_REQUIRED',
  TEMPLATE_IN_USE: 'TEMPLATE_IN_USE',
  NAME_TAKEN: 'NAME_TAKEN',
  ASSET_NOT_FOUND: 'ASSET_NOT_FOUND',
  WRONG_FILE_KIND: 'WRONG_FILE_KIND',
  WRONG_LANGUAGE: 'WRONG_LANGUAGE',
  ASSET_LANGUAGE_IN_USE: 'ASSET_LANGUAGE_IN_USE',
  FOLDER_EXISTS: 'FOLDER_EXISTS',
  FOLDER_NOT_EMPTY: 'FOLDER_NOT_EMPTY',
  FOLDER_TOO_DEEP: 'FOLDER_TOO_DEEP',
  FOLDER_NOT_FOUND: 'FOLDER_NOT_FOUND',
  FOLDER_LANGUAGE_MISMATCH: 'FOLDER_LANGUAGE_MISMATCH',
  CERTIFICATE_REVOKED: 'CERTIFICATE_REVOKED',
  CERTIFICATE_NOT_FOUND: 'CERTIFICATE_NOT_FOUND',
  RENEWAL_REQUESTED: 'RENEWAL_REQUESTED',
  NO_RENEWAL_REQUEST: 'NO_RENEWAL_REQUEST',
  TEMPLATE_INVALID: 'TEMPLATE_INVALID',
  ALWAYS_SENT: 'ALWAYS_SENT',
  LANGUAGE_NOT_FOUND: 'LANGUAGE_NOT_FOUND',
  NOT_RETRYABLE: 'NOT_RETRYABLE',
  NOT_CANCELLABLE: 'NOT_CANCELLABLE',
  LINK_EXPIRED: 'LINK_EXPIRED',
  /** Client-side only: no response (offline, CORS, server down). */
  NETWORK_ERROR: 'NETWORK_ERROR',
  /** Client-side only: response without the standard error body. */
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
})

export class ApiError extends Error {
  /**
   * @param {object} init
   * @param {number} init.status HTTP status, 0 for network errors
   * @param {string} init.code
   * @param {string} init.message
   * @param {ErrorDetail[]} [init.details]
   * @param {unknown} [init.data] `details` when the API sent an object instead of a list
   *   (e.g. `PUBLISH_BLOCKED` problems per language, `ASSET_IN_USE` usage)
   */
  constructor({ status, code, message, details, data }) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details ?? []
    this.data = data ?? null
    /** True when the API client has already ended the session for this error. */
    this.sessionEnded = false
  }
}

/**
 * Convert anything thrown by axios (or our own code) into an ApiError.
 * @param {unknown} error
 * @returns {ApiError}
 */
export function toApiError(error) {
  if (error instanceof ApiError) return error
  const err = /** @type {any} */ (error)
  const response = err?.response
  if (!response) {
    return new ApiError({
      status: 0,
      code: ErrorCodes.NETWORK_ERROR,
      message: 'Could not reach the server. Check your connection and try again.',
    })
  }
  const body = response.data?.error
  if (body && typeof body.code === 'string') {
    return new ApiError({
      status: response.status,
      code: body.code,
      message: body.message || 'Something went wrong.',
      details: Array.isArray(body.details) ? body.details : [],
      data: body.details && !Array.isArray(body.details) ? body.details : null,
    })
  }
  return new ApiError({
    status: response.status,
    code: ErrorCodes.UNKNOWN_ERROR,
    message: 'Something went wrong. Please try again.',
  })
}

/**
 * The reason a failed request should end the session, or null if it should not.
 * Matches on status and code together: `ACCOUNT_INACTIVE` is also returned as a 409
 * by "Send password reset" about the *target* user, which must not log anyone out.
 * @param {ApiError} error
 * @returns {'session' | 'inactive' | null}
 */
export function sessionEndReason(error) {
  if (error.status === 401) {
    switch (error.code) {
      case ErrorCodes.SESSION_EXPIRED:
      case ErrorCodes.UNAUTHENTICATED:
      case ErrorCodes.INVALID_TOKEN:
      case ErrorCodes.TOKEN_EXPIRED: // still expired after a refresh + replay
        return 'session'
      default:
        return null
    }
  }
  if (error.status === 403 && error.code === ErrorCodes.ACCOUNT_INACTIVE) return 'inactive'
  return null
}
