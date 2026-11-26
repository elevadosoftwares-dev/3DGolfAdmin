/**
 * The one error-to-UI helper.
 * - `VALIDATION_ERROR`: `details[].field` → matching form fields.
 * - Codes listed in `codeFields` (e.g. `EMAIL_TAKEN` → `email`) → that field.
 * - Anything else → a toast (or the caller's inline message) with the API's `message`.
 * @module lib/formErrors
 */
import { toast } from 'sonner'
import { ErrorCodes, toApiError } from '@/api/errors'

/**
 * @typedef {object} FieldError
 * @property {string} field
 * @property {string} message
 */

/**
 * @typedef {object} MappedError
 * @property {FieldError[]} fieldErrors errors that belong to a known form field
 * @property {string | null} formMessage a message for a toast / inline alert, if any
 * @property {import('@/api/errors').ApiError} error
 */

/**
 * Pure mapping, easy to test.
 * @param {unknown} rawError
 * @param {object} [options]
 * @param {string[]} [options.fields] form field names; detail fields not in this list go to formMessage
 * @param {Record<string, string>} [options.codeFields] error code → form field
 * @param {Record<string, string>} [options.fieldAliases] API field → form field
 * @returns {MappedError}
 */
export function mapApiError(rawError, { fields = [], codeFields = {}, fieldAliases = {} } = {}) {
  const error = toApiError(rawError)
  const known = new Set(fields)

  if (error.code === ErrorCodes.VALIDATION_ERROR && error.details.length > 0) {
    /** @type {FieldError[]} */
    const fieldErrors = []
    const unmatched = []
    for (const detail of error.details) {
      const field = fieldAliases[detail.field] ?? detail.field
      if (known.has(field) && !fieldErrors.some((f) => f.field === field)) {
        fieldErrors.push({ field, message: detail.message })
      } else if (!known.has(field)) {
        unmatched.push(detail.field ? `${detail.field}: ${detail.message}` : detail.message)
      }
    }
    const formMessage =
      unmatched.length > 0 ? unmatched.join('; ') : fieldErrors.length === 0 ? error.message : null
    return { fieldErrors, formMessage, error }
  }

  const codeField = codeFields[error.code]
  if (codeField) {
    return { fieldErrors: [{ field: codeField, message: error.message }], formMessage: null, error }
  }

  return { fieldErrors: [], formMessage: error.message, error }
}

/**
 * Apply an API error to a React Hook Form form, toasting anything left over.
 * Errors that already ended the session are not toasted (the login page explains).
 * @param {unknown} rawError
 * @param {object} options
 * @param {import('react-hook-form').UseFormSetError<any>} [options.setError]
 * @param {string[]} [options.fields]
 * @param {Record<string, string>} [options.codeFields]
 * @param {Record<string, string>} [options.fieldAliases]
 * @param {(message: string) => void} [options.onFormMessage] show inline instead of a toast
 * @returns {MappedError}
 */
export function handleFormError(rawError, { setError, onFormMessage, ...mapOptions } = {}) {
  const mapped = mapApiError(rawError, mapOptions)
  if (mapped.error.sessionEnded) return mapped
  mapped.fieldErrors.forEach(({ field, message }, index) =>
    setError?.(field, { type: 'server', message }, { shouldFocus: index === 0 }),
  )
  if (mapped.formMessage) {
    if (onFormMessage) onFormMessage(mapped.formMessage)
    else toast.error(mapped.formMessage)
  }
  return mapped
}

/**
 * Toast an API error (for actions without a form).
 * @param {unknown} rawError
 */
export function toastApiError(rawError) {
  const error = toApiError(rawError)
  if (!error.sessionEnded) toast.error(error.message)
}
