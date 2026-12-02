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
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { compact } from '@/hooks/useUrlParams'
import { formatBytes, MEDIA_KINDS } from '@/lib/content'
import {
  decodePlace,
  encodePlace,
  languageLabel,
  languageOf,
  placeOptions,
  SHARED,
} from '@/lib/mediaPlaces'
import { Permissions } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { AssetLabel } from './AssetPreview'
import { useMediaFolders, useMediaList } from './hooks'
import { PlaceIcon } from './PlaceSelect'
import { UploadForm } from './UploadForm'

const EVERYTHING = '__all__'

/**
 * @param {object} props
 * @param {import('@/api/types').MediaKind} props.kind
 * @param {string} [props.language] only files a lesson in this language may use
 * @param {import('@/api/types').MediaTree | undefined} props.tree
 * @param {string} props.scope `__all__` or an encoded place
 * @param {(scope: string) => void} props.onScopeChange
 * @param {string | null} [props.selectedId]
 * @param {(asset: import('@/api/types').AssetRef) => void} props.onSelect
 */
function Library({ kind, language, tree, scope, onScopeChange, selectedId, onSelect }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const place = scope === EVERYTHING ? null : decodePlace(scope)
  const params = compact({
    kind,
    q,
    page,
    pageSize: 10,
    ...(place
      ? { language: place.language, folderId: q ? undefined : (place.folderId ?? 'root') }
      : { usableIn: language }),
  })
  const { data, isPending, isError, error, refetch } = useMediaList(params)
  const options = placeOptions(tree, { languages: language ? [language, SHARED] : undefined })
  const everythingLabel = language
    ? `All ${languageLabel(tree, language)} and Shared files`
    : 'All files'

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid min-w-0 gap-1.5">
          <Label htmlFor="picker-scope" className="text-xs text-muted-foreground">
            Folder
          </Label>
          <Select
            value={scope}
            onValueChange={(next) => {
              onScopeChange(next)
              setPage(1)
            }}
          >
            <SelectTrigger id="picker-scope" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={EVERYTHING}>{everythingLabel}</SelectItem>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value} textValue={option.label}>
                  <span
                    className="flex min-w-0 items-center gap-2"
                    style={{ paddingLeft: option.depth * 14 }}
                  >
                    <PlaceIcon place={option.place} />
                    <span className="truncate">{option.label.split(' › ').pop()}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid min-w-0 gap-1.5">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            label={`Search ${MEDIA_KINDS[kind].plural.toLowerCase()}`}
            placeholder="Title or file name"
            value={q}
            onCommit={(next) => {
              setQ(next)
              setPage(1)
            }}
          />
        </div>
      </div>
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
          title={q ? 'No files match' : `No ${MEDIA_KINDS[kind].plural.toLowerCase()} here`}
          description={
            language
              ? `Only ${languageLabel(tree, language)} and Shared files can be used in this language. Upload one in the Upload tab.`
              : 'Upload one in the Upload tab.'
          }
        />
      ) : (
        <ul className="grid gap-2" aria-label="Files">
          {data.data.map((asset) => {
            const selected = asset.id === selectedId
            const where = [languageLabel(tree, languageOf(asset.languageCode)), asset.folder?.name]
              .filter(Boolean)
              .join(' › ')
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
                      detail={`${where} · ${asset.originalName} · ${formatBytes(asset.sizeBytes)}`}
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
 * Choose a file from the media library, or upload a new one, of one kind (or one of
 * `kinds`). With `language`, only that language's files and Shared files are offered,
 * and uploads go to that language unless another place is chosen.
 * @param {object} props
 * @param {boolean} props.open
 * @param {(open: boolean) => void} props.onOpenChange
 * @param {import('@/api/types').MediaKind} props.kind the (first) kind shown
 * @param {import('@/api/types').MediaKind[]} [props.kinds] let the user switch between these kinds
 * @param {string | null} [props.selectedId]
 * @param {(asset: import('@/api/types').AssetRef) => void} props.onSelect
 * @param {string} [props.title]
 * @param {string} [props.language] the lesson's language (captions: the subtitle language)
 */
export function MediaPicker({
  open,
  onOpenChange,
  kind: initialKind,
  kinds,
  selectedId,
  onSelect,
  title,
  language,
}) {
  const canUpload = usePermission(Permissions.COURSES_MANAGE)
  const { data: tree } = useMediaFolders({ enabled: open })
  const [tab, setTab] = useState('library')
  const [kind, setKind] = useState(initialKind)
  const [scope, setScope] = useState(EVERYTHING)
  const home = language ? { language, folderId: null } : { language: SHARED, folderId: null }
  const [uploadTo, setUploadTo] = useState(encodePlace(home))
  const choose = (asset) => {
    onSelect(asset)
    onOpenChange(false)
  }
  const langName = language ? languageLabel(tree, language) : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title ?? `Choose ${MEDIA_KINDS[kind].label.toLowerCase()}`}</DialogTitle>
          <DialogDescription>
            {langName
              ? `Pick a file from the ${langName} or Shared library, or upload a new ${MEDIA_KINDS[kind].types} file.`
              : `Pick a file from the media library or upload a new ${MEDIA_KINDS[kind].types} file.`}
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
            {open && (
              <Library
                key={kind}
                kind={kind}
                language={language}
                tree={tree}
                scope={scope}
                onScopeChange={(next) => {
                  setScope(next)
                  // Upload where the user is looking.
                  if (next !== EVERYTHING) setUploadTo(next)
                }}
                selectedId={selectedId}
                onSelect={choose}
              />
            )}
          </TabsContent>
          {canUpload && (
            <TabsContent value="upload">
              <UploadForm
                key={kind}
                kind={kind}
                idPrefix={`picker-${kind}`}
                destination={{
                  tree,
                  value: uploadTo,
                  onChange: setUploadTo,
                  languages: language ? [language, SHARED] : undefined,
                }}
                onUploaded={choose}
              />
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
