import { Link } from 'react-router-dom'
import { Palette } from 'lucide-react'
import { exportCertificates } from '@/api/endpoints/certificates'
import { useTimeZone } from '@/auth/authContext'
import { ExportCsvButton } from '@/components/ExportCsvButton'
import { FilterSelect } from '@/components/FilterSelect'
import { PageHeader } from '@/components/PageHeader'
import { SearchInput } from '@/components/SearchInput'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { compact, useUrlParams } from '@/hooks/useUrlParams'
import { CERTIFICATE_FILTERS } from '@/lib/certificates'
import { zonedStartOfDayISO } from '@/lib/dates'
import { useCourses } from '@/features/courses/hooks'
import { CertificateList } from './CertificateList'

const pick = (value, options) => (options.some((o) => o.value === value) ? value : '')
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v)

/** `/certificates`: the certificate register, with filters and CSV export. */
export function CertificatesPage() {
  const { get, getPage, update } = useUrlParams()
  const timeZone = useTimeZone()
  const { data: courseData } = useCourses({ sort: 'title', pageSize: 100 })
  const courseOptions = (courseData?.data ?? [])
    .filter((c) => c.status !== 'draft')
    .map((c) => ({ value: c.id, label: c.title ?? c.slug }))

  const filters = {
    q: get('q'),
    courseId: get('courseId'),
    status: pick(get('status'), CERTIFICATE_FILTERS.status),
    issueType: pick(get('issueType'), CERTIFICATE_FILTERS.issueType),
    override: pick(get('override'), CERTIFICATE_FILTERS.override),
    renewal: pick(get('renewal'), CERTIFICATE_FILTERS.renewal),
    from: isDate(get('from')) ? get('from') : '',
    to: isDate(get('to')) ? get('to') : '',
  }
  const sort = pick(get('sort'), CERTIFICATE_FILTERS.sort) || 'newest'
  const rangeError = Boolean(filters.from && filters.to && filters.from > filters.to)
  const hasFilters = Object.values(filters).some(Boolean)
  // Days are in the admin's time zone; "to" is inclusive here and exclusive in the API.
  const apiFilters = compact({
    ...filters,
    from: filters.from ? zonedStartOfDayISO(filters.from, timeZone) : undefined,
    to: filters.to ? zonedStartOfDayISO(filters.to, timeZone, 1) : undefined,
    sort,
  })
  const params = { ...apiFilters, page: getPage(), pageSize: 20 }

  return (
    <>
      <PageHeader
        title="Certificates"
        description="Every certificate issued, with its status. Students who meet a course’s requirements get theirs automatically."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/certificates/templates">
                <Palette aria-hidden="true" /> Templates
              </Link>
            </Button>
            <ExportCsvButton
              exportFn={exportCertificates}
              params={apiFilters}
              fallbackName="certificates.csv"
            />
          </>
        }
      />

      <div
        className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter certificates"
      >
        <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label="Search certificates by ID, student or course"
            placeholder="Certificate ID, student or course"
            value={filters.q}
            onCommit={(q) => update({ q }, { replace: true })}
          />
        </div>
        <FilterSelect
          id="filter-course"
          label="Course"
          value={filters.courseId}
          allLabel="All courses"
          options={courseOptions}
          onChange={(courseId) => update({ courseId })}
          className="col-span-2 sm:col-auto"
        />
        <FilterSelect
          id="filter-status"
          label="Status"
          value={filters.status}
          allLabel="Any status"
          options={CERTIFICATE_FILTERS.status}
          onChange={(status) => update({ status })}
        />
        <FilterSelect
          id="filter-issue-type"
          label="Issued how"
          value={filters.issueType}
          allLabel="Any way"
          options={CERTIFICATE_FILTERS.issueType}
          onChange={(issueType) => update({ issueType })}
        />
        <FilterSelect
          id="filter-override"
          label="Overrides"
          value={filters.override}
          allLabel="With and without"
          options={CERTIFICATE_FILTERS.override}
          onChange={(override) => update({ override })}
        />
        <FilterSelect
          id="filter-renewal"
          label="Renewal"
          value={filters.renewal}
          allLabel="Any"
          options={CERTIFICATE_FILTERS.renewal}
          onChange={(renewal) => update({ renewal })}
        />
        <FilterSelect
          id="sort"
          label="Sort by"
          value={sort}
          options={CERTIFICATE_FILTERS.sort}
          onChange={(next) => update({ sort: next === 'newest' ? null : next })}
        />
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="filter-from" className="text-xs text-muted-foreground">
            Issued from
          </Label>
          <Input
            id="filter-from"
            type="date"
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => update({ from: e.target.value })}
            className="w-full sm:w-40"
            aria-invalid={rangeError || undefined}
            aria-describedby={rangeError ? 'range-error' : undefined}
          />
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="filter-to" className="text-xs text-muted-foreground">
            To (inclusive)
          </Label>
          <Input
            id="filter-to"
            type="date"
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => update({ to: e.target.value })}
            className="w-full sm:w-40"
            aria-invalid={rangeError || undefined}
            aria-describedby={rangeError ? 'range-error' : undefined}
          />
        </div>
        {hasFilters && (
          <Button
            variant="ghost"
            className="col-span-2 sm:col-auto"
            onClick={() =>
              update({
                q: null,
                courseId: null,
                status: null,
                issueType: null,
                override: null,
                renewal: null,
                from: null,
                to: null,
              })
            }
          >
            Clear filters
          </Button>
        )}
      </div>

      {rangeError ? (
        <p id="range-error" role="alert" className="mb-4 text-sm font-medium text-destructive">
          The “from” date must be on or before the “to” date.
        </p>
      ) : (
        <CertificateList
          params={params}
          onPageChange={(page) => update({ page }, { resetPage: false })}
          emptyTitle={hasFilters ? 'No certificates match these filters' : 'No certificates yet'}
          emptyDescription={
            hasFilters
              ? 'Try a different search or clear the filters.'
              : 'Switch certificates on in a course’s Certificate tab. Students who finish it then get one automatically.'
          }
        />
      )}
    </>
  )
}
