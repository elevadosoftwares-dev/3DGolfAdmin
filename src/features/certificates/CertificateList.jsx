import { Link } from 'react-router-dom'
import { CertificateStatusBadge, OverrideBadge, RenewalBadge } from '@/components/certificateBadges'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { Pagination } from '@/components/Pagination'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ISSUE_TYPE } from '@/lib/certificates'
import { DATE_ONLY } from '@/lib/dates'
import { useCertificates } from './hooks'

const linkClass =
  'touch-target font-mono font-medium text-primary underline-offset-4 hover:underline focus-visible:underline'

/** @param {{ cert: import('@/api/types').Certificate }} props */
function CertNumber({ cert }) {
  return (
    <Link to={`/certificates/${cert.id}`} className={linkClass}>
      {cert.number}
    </Link>
  )
}

/** @param {{ cert: import('@/api/types').Certificate }} props */
function Status({ cert }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      <CertificateStatusBadge status={cert.status} />
      {cert.override && <OverrideBadge />}
      {cert.renewalRequest && <RenewalBadge />}
    </span>
  )
}

/**
 * The certificate register as phone cards and a desktop table.
 * @param {object} props
 * @param {import('@/api/endpoints/certificates').CertificateListParams} props.params
 * @param {(page: number) => void} props.onPageChange
 * @param {string} props.emptyTitle
 * @param {string} [props.emptyDescription]
 */
export function CertificateList({ params, onPageChange, emptyTitle, emptyDescription }) {
  const { data, isPending, isError, error, refetch, isFetching } = useCertificates(params)
  const columns = 6
  const course = (c) => c.course.title ?? c.course.slug

  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load certificates" />
  ) : data?.data.length === 0 ? (
    <EmptyState title={emptyTitle} description={emptyDescription} />
  ) : null

  return (
    <>
      <MobileList label="Certificates" isPending={isPending} state={state} busy={isFetching}>
        {data?.data.map((c) => (
          <MobileListItem key={c.id}>
            <span className="flex flex-wrap items-center justify-between gap-2">
              <CertNumber cert={c} />
              <Status cert={c} />
            </span>
            <span className="grid">
              <span className="font-medium wrap-anywhere">{c.studentName}</span>
              <span className="text-sm text-muted-foreground wrap-anywhere">{c.student.email}</span>
            </span>
            <span className="text-sm wrap-anywhere">{c.credentialName}</span>
            <span className="text-sm text-muted-foreground">
              Issued <FormattedDate value={c.issuedAt} options={DATE_ONLY} /> ·{' '}
              {ISSUE_TYPE[c.issueType]}
              {c.expiresAt && (
                <>
                  {' '}
                  · expires <FormattedDate value={c.expiresAt} options={DATE_ONLY} />
                </>
              )}
            </span>
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden min-w-0 rounded-lg border md:block" aria-busy={isFetching}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Certificate ID</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Issued</TableHead>
              <TableHead className="hidden lg:table-cell">Expires</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={columns} />
            ) : state ? (
              <TableMessageRow columns={columns}>{state}</TableMessageRow>
            ) : (
              data.data.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="whitespace-nowrap">
                    <CertNumber cert={c} />
                  </TableCell>
                  <TableCell className="max-w-56">
                    <span className="block truncate font-medium">{c.studentName}</span>
                    <span
                      className="block truncate text-xs text-muted-foreground"
                      title={c.student.email}
                    >
                      {c.student.email}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-64">
                    <span className="block truncate" title={course(c)}>
                      {course(c)}
                    </span>
                    {c.credentialName !== course(c) && (
                      <span
                        className="block truncate text-xs text-muted-foreground"
                        title={c.credentialName}
                      >
                        {c.credentialName}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <FormattedDate value={c.issuedAt} options={DATE_ONLY} />
                    <span className="block text-xs text-muted-foreground">
                      {ISSUE_TYPE[c.issueType]}
                    </span>
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap lg:table-cell">
                    <FormattedDate value={c.expiresAt} options={DATE_ONLY} fallback="Never" />
                  </TableCell>
                  <TableCell>
                    <Status cert={c} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination
        pagination={data?.pagination}
        onPageChange={onPageChange}
        itemLabel="certificates"
      />
    </>
  )
}
