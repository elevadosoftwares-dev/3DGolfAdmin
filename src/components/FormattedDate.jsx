import { useTimeZone } from '@/auth/authContext'
import { DATE_TIME, formatDate } from '@/lib/dates'

/**
 * A UTC timestamp shown in the user's time zone, inside a semantic <time> element.
 * @param {object} props
 * @param {string | null | undefined} props.value UTC ISO string
 * @param {Intl.DateTimeFormatOptions} [props.options]
 * @param {string} [props.fallback] shown when value is empty
 */
export function FormattedDate({ value, options = DATE_TIME, fallback = '—' }) {
  const timeZone = useTimeZone()
  if (!value) return <span className="text-muted-foreground">{fallback}</span>
  return (
    <time dateTime={value} title={`${formatDate(value, timeZone, DATE_TIME)} (${timeZone})`}>
      {formatDate(value, timeZone, options)}
    </time>
  )
}
