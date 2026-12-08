import { useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  ClipboardCheck,
  CreditCard,
  FileText,
  GraduationCap,
  Images,
  Mail,
  Minus,
  PenLine,
  Plus,
  ScrollText,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  BarChart3,
  Info,
  LifeBuoy,
} from 'lucide-react'
import { getDashboard } from '@/api/endpoints/dashboard'
import { queryKeys } from '@/api/queryKeys'
import { useMe, useTimeZone } from '@/auth/authContext'
import { ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { actionLabel } from '@/features/audit/auditFormat'
import { formatMoney } from '@/lib/content'
import { attentionItems, change, compactNumber, greeting, PERIODS } from '@/lib/dashboard'
import { formatRelative } from '@/lib/dates'
import { hasPermission, Permissions } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { ColumnChart } from './ColumnChart'

const dayFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})
/** "2026-11-26" → "26 Nov" (a calendar day, so no time zone shift). */
const formatDay = (ymd) => dayFormat.format(new Date(`${ymd}T00:00:00Z`))

const SHORTCUTS = [
  { to: '/courses', title: 'Courses', icon: BookOpen, permission: Permissions.COURSES_READ },
  {
    to: '/enrolments',
    title: 'Enrolments',
    icon: GraduationCap,
    permission: Permissions.ENROLMENTS_READ,
  },
  {
    to: '/assessments',
    title: 'Assessments',
    icon: ClipboardCheck,
    permission: Permissions.ASSESSMENTS_READ,
  },
  { to: '/attempts', title: 'Grading', icon: PenLine, permission: Permissions.ASSESSMENTS_READ },
  { to: '/payments', title: 'Payments', icon: CreditCard, permission: Permissions.PAYMENTS_READ },
  { to: '/support', title: 'Support', icon: LifeBuoy, permission: Permissions.SUPPORT_MANAGE },
  { to: '/reports', title: 'Reports', icon: BarChart3, permission: Permissions.REPORTS_READ },
  {
    to: '/certificates',
    title: 'Certificates',
    icon: Award,
    permission: Permissions.CERTIFICATES_READ,
  },
  { to: '/emails', title: 'Emails', icon: Mail, permission: Permissions.NOTIFICATIONS_READ },
  { to: '/media', title: 'Media library', icon: Images, permission: Permissions.COURSES_READ },
  { to: '/pages', title: 'Pages', icon: FileText, permission: Permissions.PAGES_MANAGE },
  { to: '/faqs', title: 'FAQs', icon: CircleHelp, permission: Permissions.PAGES_MANAGE },
  { to: '/users', title: 'Users', icon: Users, permission: Permissions.USERS_READ },
  {
    to: '/roles',
    title: 'Roles & permissions',
    icon: ShieldCheck,
    permission: Permissions.USERS_READ,
  },
  { to: '/audit-logs', title: 'Audit log', icon: ScrollText, permission: Permissions.AUDIT_READ },
]

const QUICK_ACTIONS = [
  { to: '/courses', label: 'Add a course', icon: Plus, permission: Permissions.COURSES_MANAGE },
  {
    to: '/enrolments',
    label: 'Enrol a student',
    icon: GraduationCap,
    permission: Permissions.ENROLMENTS_MANAGE,
  },
  {
    to: '/payments',
    label: 'Record a payment',
    icon: CreditCard,
    permission: Permissions.PAYMENTS_MANAGE,
  },
  { to: '/users', label: 'Invite someone', icon: UserPlus, permission: Permissions.USERS_MANAGE },
]

/** Period picker: a small segmented radio group. */
function PeriodPicker({ value, onChange }) {
  return (
    <fieldset className="flex rounded-lg border bg-card p-1">
      <legend className="sr-only">Period</legend>
      {PERIODS.map((p) => (
        <label
          key={p.value}
          className={cn(
            'cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors select-none hover:text-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
            value === p.value && 'bg-primary text-primary-foreground hover:text-primary-foreground',
          )}
        >
          <input
            type="radio"
            name="dashboard-period"
            value={p.value}
            checked={value === p.value}
            onChange={() => onChange(p.value)}
            className="sr-only"
          />
          {p.label}
        </label>
      ))}
    </fieldset>
  )
}

/** "+20%" with an arrow; the words carry the meaning, the colour only supports it. */
function Delta({ value, days }) {
  if (!value) return null
  const Icon =
    value.direction === 'up'
      ? ArrowUpRight
      : value.direction === 'down'
        ? ArrowDownRight
        : value.direction === 'new'
          ? Sparkles
          : Minus
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 text-xs">
      <span
        className={cn(
          'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium',
          value.direction === 'up' && 'bg-success-soft text-success',
          value.direction === 'new' && 'bg-success-soft text-success',
          value.direction === 'down' && 'bg-warning-soft text-warning',
          value.direction === 'flat' && 'bg-muted text-muted-foreground',
        )}
      >
        <Icon className="size-3" aria-hidden="true" />
        {value.text}
      </span>
      <span className="text-muted-foreground">vs previous {days} days</span>
    </span>
  )
}

/**
 * One headline figure.
 * @param {{ label: string, value: string, icon: any, to?: string, hint?: string, delta?: any, days: number }} props
 */
function StatTile({ label, value, icon: Icon, to, hint, delta, days }) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </span>
      <span className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums">
        {value}
      </span>
      {delta ? (
        <Delta value={delta} days={days} />
      ) : (
        hint && <span className="text-xs text-muted-foreground">{hint}</span>
      )}
    </>
  )
  const className =
    'grid min-w-0 content-start gap-2 rounded-xl border bg-card p-3 transition-colors sm:p-4'
  return to ? (
    <Link
      to={to}
      className={cn(
        className,
        'hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

function Panel({ title, action, children, className, id }) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        'grid min-w-0 content-start gap-4 rounded-xl border bg-card p-4 sm:p-5',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function Attention({ items }) {
  if (!items.length) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-success/30 bg-success-soft p-4">
        <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden="true" />
        <p className="text-sm">
          <span className="font-medium">All caught up.</span>{' '}
          <span className="text-muted-foreground">Nothing is waiting for you right now.</span>
        </p>
      </div>
    )
  }
  return (
    <section aria-labelledby="attention-title" className="grid gap-3">
      <h2 id="attention-title" className="font-semibold">
        Needs your attention
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <li key={item.key}>
            <Link
              to={item.to}
              className={cn(
                'group flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
              )}
            >
              <span
                className={cn(
                  'flex h-10 min-w-10 items-center justify-center rounded-lg px-2 font-heading text-lg font-semibold tabular-nums',
                  item.tone === 'destructive' && 'bg-destructive/10 text-destructive',
                  item.tone === 'warning' && 'bg-warning-soft text-warning',
                  item.tone === 'info' && 'bg-primary/10 text-primary',
                )}
              >
                {item.count}
              </span>
              <span className="min-w-0 flex-1 text-sm">{item.label}</span>
              <ArrowRight
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function EnrolmentChart({ enrolments, days }) {
  const [series, setSeries] = useState(/** @type {'enrolments' | 'completions'} */ ('enrolments'))
  const data = enrolments.series.map((d) => ({ date: d.date, value: d[series] }))
  const total = data.reduce((a, d) => a + d.value, 0)
  return (
    <Panel
      id="chart-enrolments"
      title={series === 'enrolments' ? 'New enrolments' : 'Courses finished'}
      action={
        <div className="flex rounded-md border p-0.5 text-xs" role="group" aria-label="Show">
          {[
            ['enrolments', 'Enrolments'],
            ['completions', 'Finished'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={series === key}
              onClick={() => setSeries(/** @type {any} */ (key))}
              className={cn(
                'touch-target rounded px-2 py-1 font-medium text-muted-foreground',
                series === key && 'bg-muted text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      <p className="-mt-2 text-sm text-muted-foreground">
        <span className="font-heading text-2xl font-semibold text-foreground tabular-nums">
          {total}
        </span>{' '}
        in the last {days} days
      </p>
      <ColumnChart
        data={data}
        label={series === 'enrolments' ? 'New enrolments' : 'Courses finished'}
        formatDay={formatDay}
      />
    </Panel>
  )
}

function RevenueChart({ payments, days }) {
  const main = payments.totals.find((t) => t.currency === payments.currency)
  const others = payments.totals.filter(
    (t) => t.currency !== payments.currency && t.amountMinor > 0,
  )
  return (
    <Panel
      id="chart-revenue"
      title="Payments received"
      action={
        <Link
          to="/payments"
          className="touch-target text-sm text-primary underline-offset-4 hover:underline"
        >
          All payments
        </Link>
      }
    >
      {payments.currency ? (
        <>
          <p className="-mt-2 flex flex-wrap items-baseline gap-x-2 text-sm text-muted-foreground">
            <span className="font-heading text-2xl font-semibold text-foreground tabular-nums">
              {formatMoney(main?.amountMinor ?? 0, payments.currency)}
            </span>
            <span>
              from {main?.count ?? 0} payment{main?.count === 1 ? '' : 's'}
            </span>
            {others.length > 0 && (
              <span>
                · plus {others.map((o) => formatMoney(o.amountMinor, o.currency)).join(', ')}
              </span>
            )}
          </p>
          <ColumnChart
            data={payments.series.map((d) => ({ date: d.date, value: d.amountMinor }))}
            label={`Received (${payments.currency})`}
            format={(v) => formatMoney(v, payments.currency).replace(/\.00$/, '')}
            formatDay={formatDay}
          />
        </>
      ) : (
        <p className="py-10 text-center text-sm text-muted-foreground">
          No payments recorded in the last {days * 2} days.
        </p>
      )}
    </Panel>
  )
}

function TopCourses({ courses }) {
  return (
    <Panel
      id="top-courses"
      title="Most active courses"
      action={
        <Link
          to="/courses"
          className="touch-target text-sm text-primary underline-offset-4 hover:underline"
        >
          All courses
        </Link>
      }
    >
      {courses.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">No students enrolled yet.</p>
      ) : (
        <ol className="grid gap-4">
          {courses.map((c, i) => (
            <li key={c.id} className="grid gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <Link
                  to={`/courses/${c.id}`}
                  className="min-w-0 truncate font-medium underline-offset-4 hover:underline"
                >
                  <span className="mr-2 text-muted-foreground tabular-nums">{i + 1}.</span>
                  {c.title}
                </Link>
                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {c.active} active
                </span>
              </div>
              <div className="flex items-center gap-3">
                <div
                  className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={c.completionRate}
                  aria-label={`${c.title}: ${c.completionRate}% finished`}
                >
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${c.completionRate}%` }}
                  />
                </div>
                <span className="w-24 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                  {c.completionRate}% finished
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}

function Activity({ items }) {
  return (
    <Panel
      id="activity"
      title="Recent activity"
      action={
        <Link
          to="/audit-logs"
          className="touch-target text-sm text-primary underline-offset-4 hover:underline"
        >
          Audit log
        </Link>
      }
    >
      {items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Nothing yet.</p>
      ) : (
        <ol className="relative grid gap-4 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-border">
          {items.map((a) => (
            <li key={a.id} className="relative grid gap-0.5 pl-6">
              <span
                className="absolute top-1.5 left-0 size-[11px] rounded-full border-2 border-card bg-primary"
                aria-hidden="true"
              />
              <span className="text-sm font-medium">{actionLabel(a.action)}</span>
              <span className="text-xs text-muted-foreground">
                {a.actorName ?? 'System'} ·{' '}
                <time dateTime={a.createdAt}>{formatRelative(a.createdAt)}</time>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}

function Loading() {
  return (
    <div className="grid gap-6" aria-busy="true" aria-label="Loading dashboard">
      <Skeleton className="h-16 w-full" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    </div>
  )
}

/** The home page: what needs doing, how things are going, and where to go next. */
export function DashboardPage() {
  const me = useMe()
  const timeZone = useTimeZone()
  const [days, setDays] = useState(/** @type {7 | 30 | 90} */ (30))
  const params = { days, tz: timeZone }
  const query = useQuery({
    queryKey: queryKeys.dashboard(params),
    queryFn: () => getDashboard(params),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    refetchInterval: 5 * 60_000,
  })
  const can = (p) => hasPermission(me, p)
  const shortcuts = SHORTCUTS.filter((s) => can(s.permission))
  const actions = QUICK_ACTIONS.filter((a) => can(a.permission))
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(
      new Date(),
    ),
  )
  const today = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone,
  }).format(new Date())
  const d = query.data

  const tiles = d
    ? [
        d.students && {
          key: 'students',
          label: 'Active students',
          value: compactNumber(d.students.active),
          icon: Users,
          to: can(Permissions.USERS_READ) ? '/users?role=student&status=active' : undefined,
          hint: `${d.students.new} new in ${days} days`,
        },
        d.enrolments && {
          key: 'enrolments',
          label: 'New enrolments',
          value: compactNumber(d.enrolments.new),
          icon: GraduationCap,
          to: '/enrolments',
          delta: change(d.enrolments.new, d.enrolments.previous),
        },
        d.enrolments && {
          key: 'completed',
          label: 'Courses finished',
          value: compactNumber(d.enrolments.completed),
          icon: TrendingUp,
          to: '/enrolments?status=completed',
          delta: change(d.enrolments.completed, d.enrolments.previousCompleted),
        },
        d.assessments && {
          key: 'pass',
          label: 'Pass rate',
          value: d.assessments.passRate == null ? '–' : `${d.assessments.passRate}%`,
          icon: ClipboardCheck,
          to: '/attempts?status=graded',
          delta: change(d.assessments.passRate, d.assessments.previousPassRate, { points: true }),
          hint: d.assessments.attempts ? undefined : `No marked attempts in ${days} days`,
        },
        d.payments?.currency && {
          key: 'revenue',
          label: 'Payments received',
          value: formatMoney(d.payments.totals[0].amountMinor, d.payments.currency).replace(
            /\.00$/,
            '',
          ),
          icon: CreditCard,
          to: '/payments',
          delta: change(d.payments.totals[0].amountMinor, d.payments.totals[0].previousMinor),
        },
        d.certificates && {
          key: 'certificates',
          label: 'Certificates issued',
          value: compactNumber(d.certificates.issued),
          icon: Award,
          to: '/certificates',
          delta: change(d.certificates.issued, d.certificates.previous),
          hint: `${d.certificates.valid} valid`,
        },
      ].filter(Boolean)
    : []

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{today}</p>
          <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere sm:text-3xl">
            {greeting(hour)}, {me?.firstName}
          </h1>
        </div>
        <PeriodPicker value={days} onChange={setDays} />
      </div>

      {actions.length > 0 && (
        <nav aria-label="Quick actions" className="mb-6 flex flex-wrap gap-2">
          {actions.map(({ to, label, icon: Icon }) => (
            <Button key={label} variant="outline" size="sm" asChild>
              <Link to={to}>
                <Icon aria-hidden="true" /> {label}
              </Link>
            </Button>
          ))}
        </nav>
      )}

      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState
          error={query.error}
          onRetry={() => query.refetch()}
          title="Could not load the dashboard"
        />
      ) : (
        <div className="grid gap-6" aria-busy={query.isFetching}>
          {d.limitedToAssignedCourses && (
            <Alert>
              <Info aria-hidden="true" />
              <AlertDescription>Figures cover the courses you are assigned to.</AlertDescription>
            </Alert>
          )}
          <Attention items={attentionItems(d)} />

          {tiles.length > 0 && (
            <section
              aria-label="Key figures"
              className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-6"
            >
              {tiles.map(({ key, ...tile }) => (
                <StatTile key={key} days={days} {...tile} />
              ))}
            </section>
          )}

          {(d.enrolments || d.payments) && (
            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
              {d.enrolments && <EnrolmentChart enrolments={d.enrolments} days={days} />}
              {d.payments && <RevenueChart payments={d.payments} days={days} />}
            </div>
          )}

          {(d.enrolments || d.activity) && (
            <div className="grid min-w-0 gap-4 lg:grid-cols-[3fr_2fr] lg:items-start">
              {d.enrolments && <TopCourses courses={d.enrolments.topCourses} />}
              {d.activity && <Activity items={d.activity} />}
            </div>
          )}
        </div>
      )}

      {shortcuts.length > 0 && (
        <section aria-labelledby="shortcuts-title" className="mt-8 grid gap-3">
          <h2 id="shortcuts-title" className="font-semibold">
            Go to
          </h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-2">
            {shortcuts.map(({ to, title, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="flex h-full items-center gap-2 rounded-lg border bg-card px-3 py-2.5 text-sm font-medium transition-colors hover:border-primary/60 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 truncate">{title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
