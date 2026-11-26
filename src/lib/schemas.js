/**
 * Shared zod rules matching the API's validation.
 * @module lib/schemas
 */
import { z } from 'zod'

export const PASSWORD_RULES = [
  'At least 8 characters',
  'At least one letter',
  'At least one number',
]

/** 8+ chars, letters and numbers, max 72 bytes (bcrypt limit). */
export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number')
  .refine((value) => new TextEncoder().encode(value).length <= 72, 'Use at most 72 bytes')

/**
 * A new password with a matching confirmation.
 * @param {string} [field] name of the password field
 */
export function newPasswordSchema(field = 'password') {
  return z
    .object({ [field]: passwordSchema, confirmPassword: z.string() })
    .refine((v) => v[field] === v.confirmPassword, {
      message: 'Passwords do not match',
      path: ['confirmPassword'],
    })
}

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Enter an email address')
  .max(255, 'Use at most 255 characters')
  .email('Enter a valid email address')

export const nameSchema = (label) =>
  z.string().trim().min(1, `Enter a ${label}`).max(100, 'Use at most 100 characters')

/** Optional; digits, spaces, + ( ) -, max 30. Empty string clears it. */
export const phoneSchema = z
  .string()
  .trim()
  .max(30, 'Use at most 30 characters')
  .regex(/^[\d\s+()-]*$/, 'Use digits, spaces and + ( ) - only')

export const ROLE_OPTIONS = /** @type {const} */ (['admin', 'instructor', 'student'])
export const STATUS_OPTIONS = /** @type {const} */ (['pending', 'active', 'inactive'])
