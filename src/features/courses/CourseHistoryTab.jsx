import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { FilterSelect } from '@/components/FilterSelect'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { contentCount, languageName } from '@/lib/content'
import { useCourseVersion, useCourseVersions } from './hooks'
import { SnapshotOutline } from './SnapshotOutline'

const COLUMNS = 6

/** One published version, exactly as it was published. */
function VersionSheet({ course, versionId, languages, onOpenChange }) {
  const { data, isPending, isError, error, refetch } = useCourseVersion(course.id, versionId)
  return (
    <Sheet open={Boolean(versionId)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>
            {data
              ? `${languageName(data.languageCode, languages)} version ${data.versionNumber}`
              : 'Version'}
          </SheetTitle>
          <SheetDescription>
            {data ? (
              <>
                Published <FormattedDate value={data.publishedAt} />
                {data.publishedBy && ` by ${data.publishedBy.name}`}.{' '}
                {data.isLive ? 'This is the live version.' : 'No longer live.'}
              </>
            ) : (
              ' '
            )}
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-5 px-4 pb-8">
          {isPending ? (
            <Skeleton className="h-48 w-full" />
          ) : isError ? (
            <ErrorState
              error={error}
              onRetry={() => refetch()}
              title="Could not load the version"
            />
          ) : (
            <>
              {data.changeNote && (
                <p className="rounded-md bg-muted/50 p-3 text-sm">
                  <span className="font-medium">What changed:</span> {data.changeNote}
                </p>
              )}
              <SnapshotOutline snapshot={data.snapshot} language={data.languageCode} showMedia />
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

/**
 * Every published version, newest first. Versions never change and are never deleted;
 * later phases link enrolments and results to them.
 * @param {import('./CourseDetailsTab').TabProps} props
 */
export function CourseHistoryTab({ course, languages }) {
  const { data, isPending, isError, error, refetch } = useCourseVersions(course.id)
  const [language, setLanguage] = useState('')
  const [openId, setOpenId] = useState(/** @type {string | null} */ (null))

  const versions = data?.filter((v) => !language || v.languageCode === language)
  const languageOptions = [...new Set(data?.map((v) => v.languageCode) ?? [])].map((code) => ({
    value: code,
    label: languageName(code, languages),
  }))

  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load versions" />
  ) : versions?.length === 0 ? (
    <EmptyState
      title="No published versions"
      description="Versions appear here each time you publish a language."
    />
  ) : null

  const liveBadge = (v) =>
    v.isLive ? (
      <Badge variant="outline" className="border-transparent bg-success-soft text-success">
        Live
      </Badge>
    ) : null

  return (
    <div className="grid gap-4">
      {languageOptions.length > 1 && (
        <FilterSelect
          id="versions-language"
          label="Language"
          value={language}
          allLabel="All languages"
          options={languageOptions}
          onChange={setLanguage}
        />
      )}

      <MobileList label="Versions" isPending={isPending} state={state}>
        {versions?.map((v) => (
          <MobileListItem key={v.id}>
            <button
              type="button"
              className="grid gap-1.5 text-left"
              onClick={() => setOpenId(v.id)}
            >
              <span className="flex flex-wrap items-center gap-2 font-medium">
                {languageName(v.languageCode, languages)} v{v.versionNumber} {liveBadge(v)}
              </span>
              <span className="text-sm wrap-anywhere">{v.title}</span>
              {v.changeNote && (
                <span className="text-sm text-muted-foreground wrap-anywhere">{v.changeNote}</span>
              )}
              <span className="text-xs text-muted-foreground">
                <FormattedDate value={v.publishedAt} />
                {v.publishedBy && ` · ${v.publishedBy.name}`}
              </span>
            </button>
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden rounded-lg border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Version</TableHead>
              <TableHead>What changed</TableHead>
              <TableHead className="hidden lg:table-cell">Content</TableHead>
              <TableHead>Published</TableHead>
              <TableHead className="hidden xl:table-cell">By</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={COLUMNS} />
            ) : state ? (
              <TableMessageRow columns={COLUMNS}>{state}</TableMessageRow>
            ) : (
              versions.map((v) => (
                <TableRow key={v.id}>
                  <TableCell className="whitespace-nowrap">
                    <span className="flex items-center gap-2">
                      {v.languageCode.toUpperCase()} v{v.versionNumber} {liveBadge(v)}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-64 truncate" title={v.changeNote ?? undefined}>
                    {v.changeNote ?? <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap lg:table-cell">
                    {contentCount(v.stats.moduleCount, v.stats.lessonCount)}
                  </TableCell>
                  <TableCell>
                    <FormattedDate value={v.publishedAt} />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    {v.publishedBy?.name ?? '—'}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => setOpenId(v.id)}>
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <VersionSheet
        course={course}
        versionId={openId}
        languages={languages}
        onOpenChange={(open) => !open && setOpenId(null)}
      />
    </div>
  )
}
