import { Link } from 'react-router-dom'
import { Info } from 'lucide-react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { exportReport, getReport } from '@/api/endpoints/reports'
import { queryKeys } from '@/api/queryKeys'
import { useMe, useTimeZone } from '@/auth/authContext'
import { usePermission } from '@/auth/usePermission'
import { ExportCsvButton } from '@/components/ExportCsvButton'
import { FilterSelect } from '@/components/FilterSelect'
import { FormattedDate } from '@/components/FormattedDate'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useUrlParams } from '@/hooks/useUrlParams'
import { formatMoney } from '@/lib/content'
import { DATE_ONLY } from '@/lib/dates'
import { todayInZone } from '@/lib/enrolments'
import { Permissions } from '@/lib/permissions'
import {
  formatCount,
  formatPeriod,
  formatRate,
  mainCurrency,
  METHOD_LABEL,
  PERIOD_NAME,
  quickRanges,
  REPORT_TABS,
} from '@/lib/reports'
import { cn } from '@/lib/utils'
import { ColumnChart } from '@/features/dashboard/ColumnChart'
import { useCourses } from '@/features/courses/hooks'

const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v)
const linkClass = 'touch-target text-primary underline-offset-4 hover:underline'

const GROUP_OPTIONS = [
  { value: 'day', label: 'By day' },
  { value: 'week', label: 'By week' },
  { value: 'month', label: 'By month' },
]

/** @param {{ label: string, value: import('react').ReactNode, hint?: string, tone?: 'warning' }} props */
function Tile({ label, value, hint, tone }) {
  return (
    <div
      className={cn(
        'grid min-w-0 content-start gap-1 rounded-xl border bg-card p-3 sm:p-4',
        tone === 'warning' && 'border-warning/50',
      )}
    >
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="font-heading text-2xl font-semibold tracking-tight tabular-nums">
        {value}
      </span>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  )
}

function Tiles({ children }) {
  return <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>
}

/**
 * A simple report table that scrolls sideways on small screens.
 * @param {{ title: string, columns: { key: string, label: string, numeric?: boolean, render?: (row: any) => import('react').ReactNode }[], rows: any[], rowKey: (row: any) => string, empty: string, note?: string }} props
 */
function ReportTable({ title, columns, rows, rowKey, empty, note }) {
  return (
    <section className="mb-6 grid min-w-0 gap-2" aria-label={title}>
      <h2 className="font-semibold">{title}</h2>
      {note && <p className="-mt-1 text-sm text-muted-foreground">{note}</p>}
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <div className="min-w-0 overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((c) => (
                  <TableHead
                    key={c.key}
                    className={cn('whitespace-nowrap', c.numeric && 'text-right')}
                  >
                    {c.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={rowKey(row)}>
                  {columns.map((c) => (
                    <TableCell
                      key={c.key}
                      className={cn(c.numeric && 'text-right tabular-nums whitespace-nowrap')}
                    >
                      {c.render ? c.render(row) : c.numeric ? formatCount(row[c.key]) : row[c.key]}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  )
}

/** Course name, linked for staff who can open courses. */
function CourseName({ id, title }) {
  const canRead = usePermission(Permissions.COURSES_READ)
  return canRead && id ? (
    <Link to={`/courses/${id}`} className={linkClass}>
      {title}
    </Link>
  ) : (
    <span>{title}</span>
  )
}

const courseColumn = {
  key: 'course',
  label: 'Course',
  render: (r) => <CourseName id={r.courseId} title={r.course} />,
}

function Chart({ title, data, label, groupBy, format }) {
  if (!data.length) return null
  const total = data.reduce((a, d) => a + d.value, 0)
  return (
    <section
      className="mb-6 grid min-w-0 gap-3 rounded-xl border bg-card p-4 sm:p-5"
      aria-label={title}
    >
      <h2 className="font-semibold">{title}</h2>
      {total === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing in this period.</p>
      ) : (
        <ColumnChart
          data={data}
          label={label}
          format={format}
          formatDay={(d) => formatPeriod(d, groupBy)}
          periodName={PERIOD_NAME[groupBy]}
        />
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// One component per report
// ---------------------------------------------------------------------------

function EnrolmentsReport({ data }) {
  const s = data.summary
  return (
    <>
      <Tiles>
        <Tile
          label="New student accounts"
          value={formatCount(s.registrations)}
          hint={s.registrations === null ? 'Shown when every course is included' : undefined}
        />
        <Tile label="New enrolments" value={formatCount(s.enrolments)} />
        <Tile label="Courses finished" value={formatCount(s.completions)} />
        <Tile label="Students with access now" value={formatCount(s.activeEnrolments)} />
      </Tiles>
      <Chart
        title="New enrolments"
        label="New enrolments"
        groupBy={data.groupBy}
        data={data.series.map((p) => ({ date: p.period, value: p.enrolments }))}
      />
      <ReportTable
        title="By course"
        rowKey={(r) => r.courseId}
        empty="No published courses."
        rows={data.rows}
        columns={[
          courseColumn,
          { key: 'newEnrolments', label: 'New enrolments', numeric: true },
          { key: 'completions', label: 'Finished', numeric: true },
          { key: 'active', label: 'Access now', numeric: true },
          { key: 'expired', label: 'Expired', numeric: true },
          { key: 'revoked', label: 'Revoked', numeric: true },
          { key: 'total', label: 'All time', numeric: true },
        ]}
      />
      <ReportTable
        title={`By ${data.groupBy}`}
        rowKey={(r) => r.period}
        empty="Nothing in this period."
        rows={data.series.filter((p) => p.enrolments || p.completions || p.registrations)}
        columns={[
          {
            key: 'period',
            label: PERIOD_NAME[data.groupBy][0],
            render: (r) => formatPeriod(r.period, data.groupBy),
          },
          ...(s.registrations === null
            ? []
            : [{ key: 'registrations', label: 'New accounts', numeric: true }]),
          { key: 'enrolments', label: 'New enrolments', numeric: true },
          { key: 'completions', label: 'Finished', numeric: true },
        ]}
      />
    </>
  )
}

const STAGE_LABEL = {
  completed: 'Finished',
  in_progress: 'In progress',
  not_started: 'Not started',
}

function ProgressReport({ data }) {
  const s = data.summary
  const canReadEnrolments = usePermission(Permissions.ENROLMENTS_READ)
  return (
    <>
      <Tiles>
        <Tile
          label="Students with access"
          value={formatCount(s.enrolments)}
          hint="Enrolled by the end date, not revoked"
        />
        <Tile
          label="Finished"
          value={formatCount(s.completed)}
          hint={`${formatRate(s.completionRate)} completion rate`}
        />
        <Tile label="In progress" value={formatCount(s.inProgress)} />
        <Tile
          label="Not started"
          value={formatCount(s.notStarted)}
          tone={s.notStarted ? 'warning' : undefined}
        />
      </Tiles>
      {data.students ? (
        <ReportTable
          title="Students"
          rowKey={(r) => r.enrolmentId}
          empty="Nobody is enrolled on this course."
          rows={data.students}
          columns={[
            {
              key: 'name',
              label: 'Student',
              render: (r) => (
                <span className="grid">
                  {canReadEnrolments ? (
                    <Link
                      to={`/enrolments/${r.enrolmentId}`}
                      className={`${linkClass} font-medium`}
                    >
                      {r.name || r.email}
                    </Link>
                  ) : (
                    <span className="font-medium">{r.name}</span>
                  )}
                  <span className="text-xs text-muted-foreground">{r.email}</span>
                </span>
              ),
            },
            {
              key: 'progress',
              label: 'Progress',
              numeric: true,
              render: (r) => `${r.progress}% (${r.completedLessons}/${r.totalLessons})`,
            },
            { key: 'stage', label: 'Stage', render: (r) => STAGE_LABEL[r.stage] },
            {
              key: 'status',
              label: 'Access',
              render: (r) => (r.status === 'active' ? 'Active' : 'Expired'),
            },
            {
              key: 'lastAccessedAt',
              label: 'Last active',
              render: (r) => (
                <FormattedDate value={r.lastAccessedAt} options={DATE_ONLY} fallback="Never" />
              ),
            },
            {
              key: 'completedAt',
              label: 'Finished on',
              render: (r) => (
                <FormattedDate value={r.completedAt} options={DATE_ONLY} fallback="–" />
              ),
            },
          ]}
        />
      ) : (
        <ReportTable
          title="By course"
          note="Choose a course above to see each student."
          rowKey={(r) => r.courseId}
          empty="Nobody is enrolled yet."
          rows={data.rows}
          columns={[
            courseColumn,
            { key: 'enrolments', label: 'Students', numeric: true },
            { key: 'notStarted', label: 'Not started', numeric: true },
            { key: 'inProgress', label: 'In progress', numeric: true },
            { key: 'completed', label: 'Finished', numeric: true },
            {
              key: 'completionRate',
              label: 'Completion rate',
              numeric: true,
              render: (r) => formatRate(r.completionRate),
            },
            {
              key: 'averageProgress',
              label: 'Average progress',
              numeric: true,
              render: (r) => `${r.averageProgress}%`,
            },
          ]}
        />
      )}
    </>
  )
}

function RevenueReport({ data }) {
  const main = mainCurrency(data.summary)
  const money = (minor, currency) => (minor === null ? '–' : formatMoney(minor, currency))
  return (
    <>
      {data.summary.length === 0 ? (
        <EmptyState title="No payments in this period" description="Try a longer date range." />
      ) : (
        <Tiles>
          {data.summary.map((s) => (
            <Tile
              key={s.currency}
              label={`Received (${s.currency})`}
              value={money(s.totalMinor, s.currency)}
              hint={[
                `${formatCount(s.transactions)} payments`,
                s.refundedMinor ? `${money(s.refundedMinor, s.currency)} refunded` : null,
                s.retakeFeesMinor ? `${money(s.retakeFeesMinor, s.currency)} retake fees` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            />
          ))}
        </Tiles>
      )}
      {main && (
        <Chart
          title={`Money received (${main})`}
          label={`Money received in ${main}`}
          groupBy={data.groupBy}
          format={(v) => formatMoney(v, main)}
          data={[...new Set(data.series.map((p) => p.period))].map((period) => ({
            date: period,
            value:
              data.series.find((p) => p.period === period && p.currency === main)?.amountMinor ?? 0,
          }))}
        />
      )}
      <ReportTable
        title="By course"
        rowKey={(r) => `${r.courseId}-${r.currency}`}
        empty="No payments in this period."
        rows={data.rows}
        columns={[
          courseColumn,
          { key: 'transactions', label: 'Payments', numeric: true },
          { key: 'complimentary', label: 'Free', numeric: true },
          {
            key: 'coursesMinor',
            label: 'Course fees',
            numeric: true,
            render: (r) => money(r.coursesMinor, r.currency),
          },
          {
            key: 'retakeFeesMinor',
            label: 'Retake fees',
            numeric: true,
            render: (r) => money(r.retakeFeesMinor, r.currency),
          },
          {
            key: 'totalMinor',
            label: 'Total',
            numeric: true,
            render: (r) => <strong>{money(r.totalMinor, r.currency)}</strong>,
          },
        ]}
      />
      <ReportTable
        title="By payment method"
        rowKey={(r) => `${r.method}-${r.currency}`}
        empty="No payments in this period."
        rows={data.byMethod}
        columns={[
          { key: 'method', label: 'Method', render: (r) => METHOD_LABEL[r.method] ?? r.method },
          { key: 'count', label: 'Payments', numeric: true },
          {
            key: 'amountMinor',
            label: 'Amount',
            numeric: true,
            render: (r) => money(r.amountMinor, r.currency),
          },
        ]}
      />
      {(data.refunds === null || data.voided.length > 0) && (
        <p className="text-sm text-muted-foreground">
          {data.voided.length > 0 &&
            `Voided in this period (not counted): ${data.voided
              .map((v) => `${v.count} × ${money(v.amountMinor, v.currency)}`)
              .join(', ')}. `}
          {data.refunds === null &&
            'Online refunds are shown when every course is included, because one order can cover several courses.'}
        </p>
      )}
    </>
  )
}

function AssessmentsReport({ data }) {
  const s = data.summary
  return (
    <>
      <Tiles>
        <Tile label="Attempts submitted" value={formatCount(s.attempts)} />
        <Tile
          label="Pass rate"
          value={formatRate(s.passRate)}
          hint={`${formatCount(s.passed)} passed, ${formatCount(s.failed)} failed`}
        />
        <Tile label="Retakes" value={formatCount(s.retakes)} />
        <Tile
          label="Waiting to be graded"
          value={formatCount(s.pendingReview)}
          tone={s.pendingReview ? 'warning' : undefined}
          hint={s.pendingReview ? 'See Grading' : undefined}
        />
      </Tiles>
      <ReportTable
        title="By assessment"
        rowKey={(r) => r.assessmentId}
        empty="No published assessments."
        rows={data.rows}
        columns={[
          {
            key: 'assessment',
            label: 'Assessment',
            render: (r) => (
              <span className="grid">
                <Link to={`/assessments/${r.assessmentId}`} className={`${linkClass} font-medium`}>
                  {r.assessment}
                </Link>
                <span className="text-xs text-muted-foreground">{r.course}</span>
              </span>
            ),
          },
          { key: 'attempts', label: 'Attempts', numeric: true },
          { key: 'students', label: 'Students', numeric: true },
          { key: 'passed', label: 'Passed', numeric: true },
          { key: 'failed', label: 'Failed', numeric: true },
          {
            key: 'passRate',
            label: 'Pass rate',
            numeric: true,
            render: (r) => formatRate(r.passRate),
          },
          {
            key: 'averageScore',
            label: 'Average score',
            numeric: true,
            render: (r) => formatRate(r.averageScore),
          },
          { key: 'pendingReview', label: 'To grade', numeric: true },
          { key: 'retakes', label: 'Retakes', numeric: true },
        ]}
      />
    </>
  )
}

function RetakesReport({ data }) {
  const s = data.summary
  const canReadUsers = usePermission(Permissions.USERS_READ)
  return (
    <>
      <Tiles>
        <Tile
          label="Retakes started"
          value={formatCount(s.retakes)}
          hint={`${formatRate(s.passRate)} passed`}
        />
        <Tile label="Paid retakes" value={formatCount(s.paid)} />
        <Tile label="Fee waived or granted" value={formatCount(s.waived + s.granted)} />
        <Tile
          label="Retake deadline passed"
          value={formatCount(s.overdue)}
          tone={s.overdue ? 'warning' : undefined}
          hint="As of today"
        />
      </Tiles>
      <ReportTable
        title="Retake deadline passed"
        note="Students who failed, haven’t passed since and missed the retake window. You can give them another chance from the assessment’s Retakes tab."
        rowKey={(r) => `${r.userId}-${r.assessmentId}`}
        empty="Nobody has missed a retake deadline."
        rows={data.rows}
        columns={[
          {
            key: 'name',
            label: 'Student',
            render: (r) => (
              <span className="grid">
                {canReadUsers ? (
                  <Link to={`/users/${r.userId}`} className={`${linkClass} font-medium`}>
                    {r.name || r.email}
                  </Link>
                ) : (
                  <span className="font-medium">{r.name}</span>
                )}
                <span className="text-xs text-muted-foreground">{r.email}</span>
              </span>
            ),
          },
          {
            key: 'assessment',
            label: 'Assessment',
            render: (r) => (
              <span className="grid">
                <Link to={`/assessments/${r.assessmentId}?tab=retakes`} className={linkClass}>
                  {r.assessment}
                </Link>
                <span className="text-xs text-muted-foreground">{r.course}</span>
              </span>
            ),
          },
          {
            key: 'attempts',
            label: 'Attempts',
            numeric: true,
            render: (r) => `${r.attemptsUsed} of ${r.attemptsAllowed ?? '∞'}`,
          },
          {
            key: 'bestScore',
            label: 'Best score',
            numeric: true,
            render: (r) => formatRate(r.bestScore),
          },
          {
            key: 'deadline',
            label: 'Deadline',
            render: (r) => <FormattedDate value={r.deadline} options={DATE_ONLY} />,
          },
          {
            key: 'daysOverdue',
            label: 'Overdue',
            numeric: true,
            render: (r) => (
              <Badge variant="outline" className="border-transparent bg-warning-soft text-warning">
                {r.daysOverdue} {r.daysOverdue === 1 ? 'day' : 'days'}
              </Badge>
            ),
          },
        ]}
      />
    </>
  )
}

function CertificatesReport({ data }) {
  const s = data.summary
  return (
    <>
      <Tiles>
        <Tile
          label="Issued"
          value={formatCount(s.issued)}
          hint={s.manual ? `${s.manual} issued manually` : undefined}
        />
        <Tile label="Reissued" value={formatCount(s.reissued)} />
        <Tile
          label="Revoked"
          value={formatCount(s.revoked)}
          tone={s.revoked ? 'warning' : undefined}
        />
        <Tile
          label="Valid today"
          value={formatCount(s.validNow)}
          hint="All time, not revoked or expired"
        />
      </Tiles>
      <ReportTable
        title="By course"
        rowKey={(r) => r.courseId}
        empty="No certificates yet."
        rows={data.rows}
        columns={[
          courseColumn,
          { key: 'issued', label: 'Issued', numeric: true },
          { key: 'reissued', label: 'Reissued', numeric: true },
          { key: 'manual', label: 'Issued manually', numeric: true },
          { key: 'revoked', label: 'Revoked', numeric: true },
          { key: 'validNow', label: 'Valid today', numeric: true },
        ]}
      />
      <ReportTable
        title="Revoked in this period"
        rowKey={(r) => r.certificateId}
        empty="No certificates were revoked in this period."
        rows={data.revoked}
        columns={[
          {
            key: 'number',
            label: 'Certificate',
            render: (r) => (
              <Link to={`/certificates/${r.certificateId}`} className={linkClass}>
                {r.number}
              </Link>
            ),
          },
          { key: 'name', label: 'Student', render: (r) => r.name || r.email },
          { key: 'course', label: 'Course' },
          {
            key: 'revokedAt',
            label: 'Revoked',
            render: (r) => <FormattedDate value={r.revokedAt} options={DATE_ONLY} />,
          },
          { key: 'revokedBy', label: 'By', render: (r) => r.revokedBy ?? '–' },
          { key: 'reason', label: 'Reason', render: (r) => r.reason ?? '–' },
        ]}
      />
    </>
  )
}

function StaffReport({ data }) {
  const s = data.summary
  const canReadUsers = usePermission(Permissions.USERS_READ)
  return (
    <>
      <Tiles>
        <Tile label="Active staff" value={`${formatCount(s.active)} of ${formatCount(s.staff)}`} />
        <Tile label="Changes made" value={formatCount(s.actions)} />
        <Tile label="Attempts graded" value={formatCount(s.graded)} />
        <Tile label="Support replies" value={formatCount(s.supportReplies)} />
      </Tiles>
      <ReportTable
        title="By person"
        note="Changes come from the audit log, grouped by area."
        rowKey={(r) => r.userId}
        empty="No staff accounts."
        rows={data.rows}
        columns={[
          {
            key: 'name',
            label: 'Name',
            render: (r) => (
              <span className="grid">
                {canReadUsers ? (
                  <Link to={`/users/${r.userId}`} className={`${linkClass} font-medium`}>
                    {r.name || r.email}
                  </Link>
                ) : (
                  <span className="font-medium">{r.name}</span>
                )}
                <span className="text-xs text-muted-foreground">
                  {r.roleName ?? r.role}
                  {r.assignedCourses > 0 &&
                    ` · ${r.assignedCourses} ${r.assignedCourses === 1 ? 'course' : 'courses'}`}
                </span>
              </span>
            ),
          },
          { key: 'actions', label: 'Changes', numeric: true },
          { key: 'graded', label: 'Graded', numeric: true },
          { key: 'supportReplies', label: 'Support replies', numeric: true },
          { key: 'content', label: 'Content', numeric: true },
          { key: 'assessments', label: 'Assessments', numeric: true },
          { key: 'enrolments', label: 'Enrolments & payments', numeric: true },
          { key: 'certificates', label: 'Certificates', numeric: true },
          { key: 'announcements', label: 'Announcements', numeric: true },
          {
            key: 'lastActiveAt',
            label: 'Last change',
            render: (r) => <FormattedDate value={r.lastActiveAt} fallback="–" />,
          },
        ]}
      />
    </>
  )
}

const VIEWS = {
  enrolments: EnrolmentsReport,
  progress: ProgressReport,
  revenue: RevenueReport,
  assessments: AssessmentsReport,
  retakes: RetakesReport,
  certificates: CertificatesReport,
  staff: StaffReport,
}

function Loading() {
  return (
    <div className="grid gap-4" aria-busy="true" aria-label="Loading report">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  )
}

/** `/reports`: figures for a date range, with CSV downloads. */
export function ReportsPage() {
  const { get, update } = useUrlParams()
  const me = useMe()
  const timeZone = useTimeZone()
  const today = todayInZone(timeZone)
  const ranges = quickRanges(today)
  const report = REPORT_TABS.some((t) => t.value === get('report')) ? get('report') : 'enrolments'
  const tab = REPORT_TABS.find((t) => t.value === report)
  const from = isDate(get('from')) ? get('from') : ranges[1].from
  const to = isDate(get('to')) ? get('to') : today
  const groupBy = GROUP_OPTIONS.some((g) => g.value === get('groupBy')) ? get('groupBy') : ''
  const rangeError = from > to

  const { data: courseData } = useCourses({ sort: 'title', pageSize: 100 })
  const courseOptions = (courseData?.data ?? [])
    .filter((c) => c.status !== 'draft')
    .map((c) => ({ value: c.id, label: c.title ?? c.slug }))
  const courseId = courseOptions.some((c) => c.value === get('courseId')) ? get('courseId') : ''

  const params = {
    from,
    to,
    tz: timeZone,
    ...(courseId && report !== 'staff' ? { courseId } : {}),
    ...(groupBy ? { groupBy } : {}),
  }
  const query = useQuery({
    queryKey: queryKeys.reports(report, params),
    queryFn: () => getReport(/** @type {any} */ (report), params),
    placeholderData: keepPreviousData,
    enabled: !rangeError,
  })
  const View = VIEWS[report]
  const hasSeries = ['enrolments', 'revenue'].includes(report)
  const activeRange = ranges.find((r) => r.from === from && r.to === to)

  return (
    <>
      <PageHeader
        title="Reports"
        description="Figures for any date range, in your time zone. Download any report as a CSV file for Excel."
        actions={
          <ExportCsvButton
            exportFn={(p) => exportReport(/** @type {any} */ (report), p)}
            params={params}
            fallbackName={`${report}-report.csv`}
            label="Download CSV"
          />
        }
      />
      {me?.limitedToAssignedCourses && (
        <Alert className="mb-4">
          <Info aria-hidden="true" />
          <AlertDescription>
            {report === 'staff'
              ? 'You see your own activity only.'
              : 'Figures cover the courses you are assigned to.'}
          </AlertDescription>
        </Alert>
      )}

      <Tabs value={report} onValueChange={(value) => update({ report: value, groupBy: null })}>
        <TabsList className="mb-2 grid h-auto w-full grid-cols-2 gap-1 sm:inline-flex sm:w-fit sm:flex-wrap sm:gap-0">
          {REPORT_TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="h-8">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <p className="mb-4 text-sm text-muted-foreground">{tab.description}</p>

      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Quick date ranges">
        {ranges.map((r) => (
          <Button
            key={r.label}
            size="sm"
            variant={activeRange?.label === r.label ? 'secondary' : 'outline'}
            aria-pressed={activeRange?.label === r.label}
            onClick={() => update({ from: r.from, to: r.to === today ? null : r.to })}
          >
            {r.label}
          </Button>
        ))}
      </div>
      <div
        className="mb-6 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Report filters"
      >
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="report-from" className="text-xs text-muted-foreground">
            From
          </Label>
          <Input
            id="report-from"
            type="date"
            value={from}
            max={to}
            onChange={(e) => update({ from: e.target.value || null })}
            className="w-full sm:w-40"
            aria-invalid={rangeError || undefined}
          />
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="report-to" className="text-xs text-muted-foreground">
            To (inclusive)
          </Label>
          <Input
            id="report-to"
            type="date"
            value={to}
            min={from}
            max={today}
            onChange={(e) =>
              update({ to: e.target.value === today ? null : e.target.value || null })
            }
            className="w-full sm:w-40"
            aria-invalid={rangeError || undefined}
          />
        </div>
        {report !== 'staff' && (
          <FilterSelect
            id="report-course"
            label="Course"
            value={courseId}
            allLabel={me?.limitedToAssignedCourses ? 'All my courses' : 'All courses'}
            options={courseOptions}
            onChange={(value) => update({ courseId: value })}
            className="col-span-2 sm:col-auto sm:w-64"
            triggerClassName="w-full"
          />
        )}
        {hasSeries && (
          <FilterSelect
            id="report-group"
            label="Chart"
            value={groupBy || query.data?.groupBy || 'day'}
            options={GROUP_OPTIONS}
            onChange={(value) => update({ groupBy: value })}
          />
        )}
      </div>

      {rangeError ? (
        <p role="alert" className="mb-4 text-sm font-medium text-destructive">
          The “from” date must be on or before the “to” date.
        </p>
      ) : query.isError ? (
        <ErrorState
          error={query.error}
          onRetry={() => query.refetch()}
          title="Could not load this report"
        />
      ) : query.isPending || query.data?.report !== report ? (
        <Loading />
      ) : (
        <div
          aria-busy={query.isFetching}
          className={cn(query.isFetching && 'opacity-70 transition-opacity')}
        >
          <View data={query.data} />
        </div>
      )}
    </>
  )
}
