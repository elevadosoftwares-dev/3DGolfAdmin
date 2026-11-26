import { useState } from 'react'
import { Check } from 'lucide-react'
import { usePermission } from '@/auth/usePermission'
import { FilterSelect } from '@/components/FilterSelect'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { EmptyState, ErrorState } from '@/components/states'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { compact } from '@/hooks/useUrlParams'
import { formatBytes, MEDIA_KINDS } from '@/lib/content'
import { Permissions } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { AssetLabel } from './AssetPreview'
import { useMediaList } from './hooks'
import { UploadForm } from './UploadForm'

/**
 * @param {object} props
 * @param {import('@/api/types').MediaKind} props.kind
 * @param {string | null} [props.selectedId]
 * @param {(asset: import('@/api/types').AssetRef) => void} props.onSelect
 */
function Library({ kind, selectedId, onSelect }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const params = compact({ kind, q, page, pageSize: 10 })
  const { data, isPending, isError, error, refetch } = useMediaList(params)

  return (
    <div className="grid gap-3">
      <SearchInput
        label={`Search ${MEDIA_KINDS[kind].plural.toLowerCase()}`}
        placeholder="Title or file name"
        value={q}
        onCommit={(next) => {
          setQ(next)
          setPage(1)
        }}
      />
      {isPending ? (
        <div className="grid gap-2" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} title="Could not load files" />
      ) : data.data.length === 0 ? (
        <EmptyState
          title={q ? 'No files match' : `No ${MEDIA_KINDS[kind].plural.toLowerCase()} yet`}
          description="Upload one in the Upload tab."
        />
      ) : (
        <ul className="grid gap-2" aria-label="Files">
          {data.data.map((asset) => {
            const selected = asset.id === selectedId
            return (
              <li key={asset.id}>
                <button
                  type="button"
                  onClick={() => onSelect(asset)}
                  aria-pressed={selected}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-md border p-3 text-left text-sm transition-colors hover:bg-accent/50',
                    'focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                    selected && 'border-primary bg-accent/40',
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <AssetLabel
                      asset={asset}
                      detail={`${asset.originalName} · ${formatBytes(asset.sizeBytes)}`}
                    />
                  </span>
                  {selected && <Check className="size-4 text-primary" aria-label="Selected" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <Pagination pagination={data?.pagination} onPageChange={setPage} itemLabel="files" />
    </div>
  )
}

/**
 * Choose a file from the media library, or upload a new one, of one kind (or one of `kinds`).
 * @param {object} props
 * @param {boolean} props.open
 * @param {(open: boolean) => void} props.onOpenChange
 * @param {import('@/api/types').MediaKind} props.kind the (first) kind shown
 * @param {import('@/api/types').MediaKind[]} [props.kinds] let the user switch between these kinds
 * @param {string | null} [props.selectedId]
 * @param {(asset: import('@/api/types').AssetRef) => void} props.onSelect
 * @param {string} [props.title]
 */
export function MediaPicker({
  open,
  onOpenChange,
  kind: initialKind,
  kinds,
  selectedId,
  onSelect,
  title,
}) {
  const canUpload = usePermission(Permissions.COURSES_MANAGE)
  const [tab, setTab] = useState('library')
  const [kind, setKind] = useState(initialKind)
  const choose = (asset) => {
    onSelect(asset)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title ?? `Choose ${MEDIA_KINDS[kind].label.toLowerCase()}`}</DialogTitle>
          <DialogDescription>
            Pick a file from the media library or upload a new {MEDIA_KINDS[kind].types} file.
          </DialogDescription>
        </DialogHeader>
        {kinds && kinds.length > 1 && (
          <FilterSelect
            id="picker-kind"
            label="File type"
            value={kind}
            options={kinds.map((k) => ({ value: k, label: MEDIA_KINDS[k].plural }))}
            onChange={setKind}
          />
        )}
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="mb-2">
            <TabsTrigger value="library">Library</TabsTrigger>
            {canUpload && <TabsTrigger value="upload">Upload</TabsTrigger>}
          </TabsList>
          <TabsContent value="library">
            {open && <Library key={kind} kind={kind} selectedId={selectedId} onSelect={choose} />}
          </TabsContent>
          {canUpload && (
            <TabsContent value="upload">
              <UploadForm key={kind} kind={kind} idPrefix={`picker-${kind}`} onUploaded={choose} />
            </TabsContent>
          )}
        </Tabs>
        {selectedId && (
          <div className="flex justify-end">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Keep current file
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
