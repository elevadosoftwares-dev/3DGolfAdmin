import { z } from 'zod'
import { SLUG_MESSAGE, SLUG_PATTERN } from '@/lib/content'

/** Same rules as the API. */
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Enter a URL name')
  .max(120, 'Use at most 120 characters')
  .regex(SLUG_PATTERN, SLUG_MESSAGE)

export const titleSchema = z
  .string()
  .trim()
  .min(1, 'Enter a title')
  .max(200, 'Use at most 200 characters')

export const summarySchema = z.string().trim().max(500, 'Use at most 500 characters')

export const markdownSchema = z.string().max(100_000, 'Use at most 100,000 characters')

/** Text input for whole days; empty means "no expiry". */
export const accessDaysSchema = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\d+$/.test(v), 'Enter a whole number of days')
  .refine((v) => v === '' || (Number(v) >= 1 && Number(v) <= 3650), 'Use 1 to 3650 days')

/** Text input for whole minutes; empty means "not set". */
export const minutesSchema = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\d+$/.test(v), 'Enter a whole number of minutes')
  .refine((v) => v === '' || (Number(v) >= 1 && Number(v) <= 1440), 'Use 1 to 1440 minutes')

/** '' → null, '30' → 30 */
export const toNumberOrNull = (value) => (value === '' || value == null ? null : Number(value))

export const MARKDOWN_HINT =
  'Markdown is supported: ## headings, **bold**, - lists, [links](https://…).'
