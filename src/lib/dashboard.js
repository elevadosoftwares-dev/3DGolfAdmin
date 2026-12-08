/**
 * Helpers for the dashboard: comparisons with the previous period, chart scales and
 * the "needs your attention" list.
 * @module lib/dashboard
 */

export const PERIODS = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
]

/**
 * How a figure moved against the previous period of the same length.
 * @param {number | null | undefined} current
 * @param {number | null | undefined} previous
 * @param {{ points?: boolean }} [options] compare percentages in points (pass rate)
 * @returns {{ direction: 'up' | 'down' | 'flat' | 'new', text: string } | null}
 */
export function change(current, previous, { points = false } = {}) {
  if (current == null || previous == null) return null
  if (current === previous) return { direction: 'flat', text: 'No change' }
  if (points) {
    const diff = current - previous
    return { direction: diff > 0 ? 'up' : 'down', text: `${diff > 0 ? '+' : ''}${diff} pts` }
  }
  if (previous === 0) return { direction: 'new', text: 'New this period' }
  const pct = Math.round(((current - previous) / previous) * 100)
  if (pct === 0) return { direction: current > previous ? 'up' : 'down', text: '<1%' }
  return { direction: pct > 0 ? 'up' : 'down', text: `${pct > 0 ? '+' : ''}${pct}%` }
}

/**
 * A round axis maximum and 3–5 ticks for counts or amounts.
 * @param {number[]} values
 * @returns {{ max: number, ticks: number[] }}
 */
export function niceScale(values) {
  const top = Math.max(0, ...values)
  if (top <= 0) return { max: 4, ticks: [0, 2, 4] }
  const rough = top / 4
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power
  const wholeStep = top < 4 ? 1 : Math.max(1, Math.ceil(step))
  const max = Math.ceil(top / wholeStep) * wholeStep
  const ticks = []
  for (let t = 0; t <= max + 1e-9; t += wholeStep) ticks.push(Math.round(t * 100) / 100)
  return { max, ticks }
}

/** "Good morning" / "Good afternoon" / "Good evening" for an hour 0–23. */
export function greeting(hour) {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

/** Compact numbers for tiles: 950, 1.2k, 12k, 1.3m. */
export function compactNumber(n) {
  if (n == null) return '–'
  if (Math.abs(n) < 1000) return String(n)
  return new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 })
    .format(n)
    .toLowerCase()
}

/**
 * Things someone should look at, from the dashboard data. Only sections the viewer may
 * see are present in the data, so permissions are already applied.
 * @param {import('@/api/types').Dashboard} d
 * @returns {{ key: string, count: number, label: string, to: string, tone: 'warning' | 'destructive' | 'info' }[]}
 */
export function attentionItems(d) {
  const items = []
  const add = (key, count, one, many, to, tone) => {
    if (count > 0) items.push({ key, count, label: count === 1 ? one : many, to, tone })
  }
  if (d.support) {
    add(
      'support-late',
      d.support.waitingOver24h,
      'help request waiting over a day',
      'help requests waiting over a day',
      '/support?status=open&sort=waiting',
      'destructive',
    )
    add(
      'support',
      d.support.open - d.support.waitingOver24h,
      'help request to answer',
      'help requests to answer',
      '/support?status=open',
      'warning',
    )
  }
  if (d.assessments)
    add(
      'grading',
      d.assessments.pendingReview,
      'answer to mark',
      'answers to mark',
      '/attempts',
      'warning',
    )
  if (d.emails)
    add(
      'emails',
      d.emails.failed,
      'email failed to send',
      'emails failed to send',
      '/emails?status=failed',
      'destructive',
    )
  if (d.certificates)
    add(
      'renewals',
      d.certificates.renewalRequests,
      'certificate renewal request',
      'certificate renewal requests',
      '/certificates?renewal=requested',
      'info',
    )
  if (d.enrolments)
    add(
      'expiring',
      d.enrolments.expiringSoon,
      'student’s access ends within 14 days',
      'students’ access ends within 14 days',
      '/enrolments?status=active&sort=expiresSoon',
      'info',
    )
  if (d.courses)
    add(
      'drafts',
      d.courses.draft,
      'course still in draft',
      'courses still in draft',
      '/courses?status=draft',
      'info',
    )
  return items
}
