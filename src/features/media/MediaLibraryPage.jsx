import { useState } from 'react'
import { Upload } from 'lucide-react'
import { Can } from '@/auth/Can'
import { FilterSelect } from '@/components/FilterSelect'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { compact, useUrlParams } from '@/hooks/useUrlParams'
import { formatBytes, MEDIA_KIND_OPTIONS, MEDIA_KINDS } from '@/lib/content'
import { DATE_ONLY } from '@/lib/dates'
import { Permissions } from '@/lib/permissions'
import { AssetLabel } from './AssetPreview'
import { useMediaList } from './hooks'
import { MediaDetailSheet } from './MediaDetailSheet'
import { UploadForm } from './UploadForm'

const COLUMNS = 5
const pick = (value, options) => (options.some((o) => o.value === value) ? value : '')

/** `/media`: every uploaded video, PDF, caption file and image. */
export function MediaLibraryPage() {
  const { get, getPage, update } = useUrlParams()
  const [uploadOpen, setUploadOpen] = useState(false)
  const selectedId = get('file') || null

  const filters = { q: get('q'), kind: pick(get('kind'), MEDIA_KIND_OPTIONS) }
  const params = compact({ ...filters, page: getPage(), pageSize: 20 })
  const { data, isPending, isError, error, refetch, isFetching } = useMediaList(params)
  const hasFilters = Boolean(filters.q || filters.kind)
  const open = (id) => update({ file: id }, { resetPage: false })

  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load files" />
  ) : data?.data.length === 0 ? (
    <EmptyState
      title={hasFilters ? 'No files match these filters' : 'No files yet'}
      description={hasFilters ? 'Try a different search or clear the filters.' : undefined}
    />
  ) : null

  return (
    <>
      <PageHeader
        title="Media library"
        description="Videos, PDFs, caption files and images used by courses."
        actions={
          <Can permission={Permissions.COURSES_MANAGE}>
            <Button onClick={() => setUploadOpen(true)}>
              <Upload aria-hidden="true" /> Upload file
            </Button>
          </Can>
        }
      />

      <div
        className="mb-4 grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
        role="search"
        aria-label="Filter files"
      >
        <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label="Search files by title or file name"
            placeholder="Title or file name"
            value={filters.q}
            onCommit={(q) => update({ q }, { replace: true })}
          />
        </div>
        <FilterSelect
          id="filter-kind"
          label="Type"
          value={filters.kind}
          allLabel="All types"
          options={MEDIA_KIND_OPTIONS}
          onChange={(kind) => update({ kind })}
        />
        {hasFilters && (
          <Button variant="ghost" onClick={() => update({ q: null, kind: null })}>
            Clear filters
          </Button>
        )}
      </div>

      <MobileList label="Files" isPending={isPending} state={state} busy={isFetching}>
        {data?.data.map((asset) => (
          <MobileListItem key={asset.id}>
            <button
              type="button"
              className="grid min-w-0 gap-1 text-left"
              onClick={() => open(asset.id)}
            >
              <AssetLabel asset={asset} detail={asset.originalName} />
              <span className="text-xs text-muted-foreground">
                {MEDIA_KINDS[asset.kind]?.label} · {formatBytes(asset.sizeBytes)} ·{' '}
                <FormattedDate value={asset.createdAt} options={DATE_ONLY} />
              </span>
            </button>
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden rounded-lg border md:block" aria-busy={isFetching}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>File</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Size</TableHead>
              <TableHead className="hidden lg:table-cell">Uploaded by</TableHead>
              <TableHead className="hidden xl:table-cell">Uploaded</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={COLUMNS} />
            ) : state ? (
              <TableMessageRow columns={COLUMNS}>{state}</TableMessageRow>
            ) : (
              data.data.map((asset) => (
                <TableRow key={asset.id}>
                  <TableCell className="max-w-80">
                    <button
                      type="button"
                      onClick={() => open(asset.id)}
                      className="block w-full min-w-0 rounded text-left text-primary hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <AssetLabel asset={asset} detail={asset.originalName} />
                    </button>
                  </TableCell>
                  <TableCell>{MEDIA_KINDS[asset.kind]?.label ?? asset.kind}</TableCell>
                  <TableCell className="tabular-nums">{formatBytes(asset.sizeBytes)}</TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {asset.uploadedBy?.name ?? '—'}
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    <FormattedDate value={asset.createdAt} options={DATE_ONLY} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination
        pagination={data?.pagination}
        onPageChange={(next) => update({ page: next }, { resetPage: false })}
        itemLabel="files"
      />

      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Upload file</DialogTitle>
            <DialogDescription>
              The file type is checked from the file itself, not its name.
            </DialogDescription>
          </DialogHeader>
          {uploadOpen && (
            <UploadForm
              onCancel={() => setUploadOpen(false)}
              onUploaded={(asset) => {
                setUploadOpen(false)
                open(asset.id)
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <MediaDetailSheet
        assetId={selectedId}
        onOpenChange={(next) => !next && update({ file: null }, { resetPage: false })}
      />
    </>
  )
}
