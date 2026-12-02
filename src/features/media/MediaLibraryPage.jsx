import { useState } from 'react'
import { ChevronRight, Folder, FolderInput, FolderPlus, Pencil, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorCodes, toApiError } from '@/api/errors'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FilterSelect } from '@/components/FilterSelect'
import { FormattedDate } from '@/components/FormattedDate'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { SearchInput } from '@/components/SearchInput'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { compact, useUrlParams } from '@/hooks/useUrlParams'
import { formatBytes, MEDIA_KIND_OPTIONS, MEDIA_KINDS } from '@/lib/content'
import { DATE_ONLY } from '@/lib/dates'
import { toastApiError } from '@/lib/formErrors'
import {
  childFolders,
  decodePlace,
  encodePlace,
  folderPath,
  languageLabel,
  placeLabel,
  SHARED,
  visibleLanguages,
} from '@/lib/mediaPlaces'
import { Permissions } from '@/lib/permissions'
import { AssetLabel } from './AssetPreview'
import { FolderDialog } from './FolderDialog'
import { useDeleteMediaFolder, useMediaFolders, useMediaList } from './hooks'
import { MediaDetailSheet } from './MediaDetailSheet'
import { MoveDialog } from './MoveDialog'
import { PlaceSelect } from './PlaceSelect'
import { PlaceTree } from './PlaceTree'
import { UploadForm } from './UploadForm'

const pick = (value, options) => (options.some((o) => o.value === value) ? value : '')

/** "Spanish › Putting course › Module 1" with every level clickable but the last. */
function Breadcrumb({ tree, place, onSelect }) {
  const path = folderPath(tree.folders, place.folderId)
  const levels = [
    {
      key: place.language,
      label: languageLabel(tree, place.language),
      place: { language: place.language, folderId: null },
    },
    ...path.map((f) => ({
      key: f.id,
      label: f.name,
      place: { language: place.language, folderId: f.id },
    })),
  ]
  return (
    <nav aria-label="Folder path" className="min-w-0">
      <ol className="flex flex-wrap items-center gap-1 text-lg font-semibold">
        {levels.map((level, i) => (
          <li key={level.key} className="flex min-w-0 items-center gap-1">
            {i > 0 && (
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            )}
            {i === levels.length - 1 ? (
              <span aria-current="page" className="wrap-anywhere">
                {level.label}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onSelect(level.place)}
                className="rounded text-muted-foreground wrap-anywhere hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                {level.label}
              </button>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

/**
 * `/media`: videos, PDFs, captions and images, by language (each language has its own
 * videos) and folder. Shared holds files every language may use.
 */
export function MediaLibraryPage() {
  const { get, getPage, update } = useUrlParams()
  const canManage = usePermission(Permissions.COURSES_MANAGE)
  const folders = useMediaFolders()
  const tree = folders.data

  // The open place: from the URL, else the default language.
  const fallback = tree
    ? { language: visibleLanguages(tree)[0]?.code ?? SHARED, folderId: null }
    : null
  const fromUrl = decodePlace(get('place'))
  const known =
    fromUrl &&
    tree &&
    (fromUrl.language === SHARED || tree.languages.some((l) => l.code === fromUrl.language)) &&
    (!fromUrl.folderId || tree.folders.some((f) => f.id === fromUrl.folderId))
  const place = known ? fromUrl : fallback
  const currentFolder = place?.folderId ? tree.folders.find((f) => f.id === place.folderId) : null

  const filters = { q: get('q'), kind: pick(get('kind'), MEDIA_KIND_OPTIONS) }
  const searching = Boolean(filters.q)
  const params = place
    ? compact({
        language: place.language,
        // A search covers every folder of the language.
        folderId: searching ? undefined : (place.folderId ?? 'root'),
        ...filters,
        page: getPage(),
        pageSize: 20,
      })
    : {}
  const files = useMediaList(params, { enabled: Boolean(place) })
  const { data, isError, error, refetch, isFetching } = files
  const isPending = !place || files.isPending
  const subfolders =
    place && !searching ? childFolders(tree.folders, place.language, place.folderId) : []

  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadTo, setUploadTo] = useState('')
  const [folderDialog, setFolderDialog] = useState(/** @type {'new' | 'rename' | null} */ (null))
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [moving, setMoving] = useState(/** @type {import('@/api/types').MediaAsset[]} */ ([]))
  const [selected, setSelected] = useState(/** @type {Set<string>} */ (new Set()))
  const deleteFolder = useDeleteMediaFolder()
  const selectedId = get('file') || null

  const go = (next) => {
    setSelected(new Set())
    update({ place: encodePlace(next), q: null }, {})
  }
  const open = (id) => update({ file: id }, { resetPage: false })
  const pageFiles = data?.data ?? []
  const selectedFiles = pageFiles.filter((a) => selected.has(a.id))
  const toggle = (id, on) =>
    setSelected((s) => {
      const next = new Set(s)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  const allSelected = pageFiles.length > 0 && selectedFiles.length === pageFiles.length

  const onDeleteFolder = async () => {
    try {
      await deleteFolder.mutateAsync(currentFolder.id)
      toast.success(`Folder “${currentFolder.name}” deleted`)
      go({ language: place.language, folderId: currentFolder.parentId })
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.code === ErrorCodes.FOLDER_NOT_EMPTY) {
        toast.error('This folder isn’t empty. Move or delete the files and folders inside first.')
      } else toastApiError(err)
      throw err
    }
  }

  const where = place && tree ? placeLabel(tree, place) : ''
  const empty =
    data?.data.length === 0 &&
    (searching || filters.kind ? (
      <EmptyState
        title="No files match"
        description={
          searching
            ? `Nothing in ${languageLabel(tree, place.language)} matches. Try another search or clear the filters.`
            : 'Try a different type or clear the filters.'
        }
      />
    ) : (
      <EmptyState
        title="This folder is empty"
        description={canManage ? 'Upload a file or create a folder here.' : undefined}
      />
    ))
  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load files" />
  ) : (
    empty || null
  )
  const columns = canManage ? 7 : 5
  // A folder holding only folders: show the folders, not an empty file list.
  const onlyFolders =
    !isPending &&
    !isError &&
    pageFiles.length === 0 &&
    subfolders.length > 0 &&
    !searching &&
    !filters.kind

  return (
    <>
      <PageHeader
        title="Media library"
        description="Each language has its own videos and files. Shared files can be used by every language."
        actions={
          canManage && (
            <>
              <Button variant="outline" onClick={() => setFolderDialog('new')} disabled={!place}>
                <FolderPlus aria-hidden="true" /> New folder
              </Button>
              <Button
                onClick={() => {
                  setUploadTo(place ? encodePlace(place) : SHARED)
                  setUploadOpen(true)
                }}
                disabled={!place}
              >
                <Upload aria-hidden="true" /> Upload file
              </Button>
            </>
          )
        }
      />

      {folders.isError ? (
        <ErrorState
          error={folders.error}
          onRetry={() => folders.refetch()}
          title="Could not load the folders"
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <aside className="hidden lg:block" aria-label="Library folders">
            {tree ? (
              <div className="sticky top-4 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-lg border p-2">
                <PlaceTree tree={tree} current={place} onSelect={go} />
              </div>
            ) : (
              <div className="grid gap-2 rounded-lg border p-3" aria-hidden="true">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-7 w-full" />
                ))}
              </div>
            )}
          </aside>

          <section className="grid min-w-0 content-start gap-4" aria-label="Files">
            <div className="grid gap-1.5 lg:hidden">
              <Label htmlFor="media-place">Folder</Label>
              <PlaceSelect
                id="media-place"
                tree={tree}
                value={place ? encodePlace(place) : ''}
                onChange={(v) => go(decodePlace(v))}
              />
            </div>

            {tree && place && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Breadcrumb tree={tree} place={place} onSelect={go} />
                {canManage && currentFolder && (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => setFolderDialog('rename')}>
                      <Pencil aria-hidden="true" /> Rename folder
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setConfirmDelete(true)}>
                      <Trash2 aria-hidden="true" /> Delete folder
                    </Button>
                  </div>
                )}
              </div>
            )}

            <div
              className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap"
              role="search"
              aria-label="Filter files"
            >
              <div className="col-span-2 grid min-w-0 gap-1.5 sm:w-72">
                <span className="text-xs text-muted-foreground" aria-hidden="true">
                  Search {place ? `all of ${languageLabel(tree, place.language)}` : ''}
                </span>
                <SearchInput
                  label={`Search ${place ? languageLabel(tree, place.language) : ''} files by title or file name`}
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
              {(filters.q || filters.kind) && (
                <Button variant="ghost" onClick={() => update({ q: null, kind: null })}>
                  Clear filters
                </Button>
              )}
            </div>

            {subfolders.length > 0 && (
              <ul
                className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3"
                aria-label="Folders"
              >
                {subfolders.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => go({ language: place.language, folderId: f.id })}
                      className="flex w-full min-w-0 items-center gap-3 rounded-lg border bg-card p-3 text-left transition-colors hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      <Folder className="size-5 shrink-0 text-primary" aria-hidden="true" />
                      <span className="grid min-w-0">
                        <span className="truncate font-medium">{f.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {f.fileCount} file{f.fileCount === 1 ? '' : 's'}
                          {f.folderCount > 0 &&
                            ` · ${f.folderCount} folder${f.folderCount === 1 ? '' : 's'}`}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {canManage && selectedFiles.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/40 px-3 py-2 text-sm"
                role="status"
              >
                <span>{selectedFiles.length} selected</span>
                <Button size="sm" onClick={() => setMoving(selectedFiles)}>
                  <FolderInput aria-hidden="true" /> Move selected
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                  Clear selection
                </Button>
              </div>
            )}

            {!onlyFolders && (
              <>
                <MobileList label="Files" isPending={isPending} state={state} busy={isFetching}>
                  {pageFiles.map((asset) => (
                    <MobileListItem key={asset.id} className="grid-cols-[1fr_auto] items-center">
                      <button
                        type="button"
                        className="grid min-w-0 gap-1 text-left"
                        onClick={() => open(asset.id)}
                      >
                        <AssetLabel asset={asset} detail={asset.originalName} />
                        <span className="text-xs text-muted-foreground">
                          {MEDIA_KINDS[asset.kind]?.label} · {formatBytes(asset.sizeBytes)} ·{' '}
                          <FormattedDate value={asset.createdAt} options={DATE_ONLY} />
                          {searching &&
                            ` · ${asset.folder?.name ?? languageLabel(tree, place.language)}`}
                        </span>
                      </button>
                      {canManage && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Move ${asset.title || asset.originalName}`}
                          onClick={() => setMoving([asset])}
                        >
                          <FolderInput aria-hidden="true" />
                        </Button>
                      )}
                    </MobileListItem>
                  ))}
                </MobileList>

                <div className="hidden rounded-lg border md:block" aria-busy={isFetching}>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {canManage && (
                          <TableHead className="w-10">
                            <Checkbox
                              aria-label="Select all files on this page"
                              checked={
                                allSelected ? true : selectedFiles.length ? 'indeterminate' : false
                              }
                              disabled={pageFiles.length === 0}
                              onCheckedChange={(on) =>
                                setSelected(on ? new Set(pageFiles.map((a) => a.id)) : new Set())
                              }
                            />
                          </TableHead>
                        )}
                        <TableHead>File</TableHead>
                        <TableHead>{searching ? 'Folder' : 'Type'}</TableHead>
                        <TableHead>Size</TableHead>
                        <TableHead className="hidden lg:table-cell">Uploaded by</TableHead>
                        <TableHead className="hidden xl:table-cell">Uploaded</TableHead>
                        {canManage && (
                          <TableHead className="w-12">
                            <span className="sr-only">Actions</span>
                          </TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isPending ? (
                        <TableSkeletonRows columns={columns} />
                      ) : state ? (
                        <TableMessageRow columns={columns}>{state}</TableMessageRow>
                      ) : (
                        pageFiles.map((asset) => {
                          const name = asset.title || asset.originalName
                          return (
                            <TableRow
                              key={asset.id}
                              data-state={selected.has(asset.id) ? 'selected' : undefined}
                            >
                              {canManage && (
                                <TableCell>
                                  <Checkbox
                                    aria-label={`Select ${name}`}
                                    checked={selected.has(asset.id)}
                                    onCheckedChange={(on) => toggle(asset.id, on === true)}
                                  />
                                </TableCell>
                              )}
                              <TableCell className="max-w-80">
                                <button
                                  type="button"
                                  onClick={() => open(asset.id)}
                                  className="block w-full min-w-0 rounded text-left text-primary hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                                >
                                  <AssetLabel asset={asset} detail={asset.originalName} />
                                </button>
                              </TableCell>
                              <TableCell>
                                {searching
                                  ? (asset.folder?.name ?? (
                                      <span className="text-muted-foreground">Top level</span>
                                    ))
                                  : (MEDIA_KINDS[asset.kind]?.label ?? asset.kind)}
                              </TableCell>
                              <TableCell className="tabular-nums">
                                {formatBytes(asset.sizeBytes)}
                              </TableCell>
                              <TableCell className="hidden lg:table-cell">
                                {asset.uploadedBy?.name ?? '—'}
                              </TableCell>
                              <TableCell className="hidden xl:table-cell">
                                <FormattedDate value={asset.createdAt} options={DATE_ONLY} />
                              </TableCell>
                              {canManage && (
                                <TableCell>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={`Move ${name}`}
                                    onClick={() => setMoving([asset])}
                                  >
                                    <FolderInput aria-hidden="true" />
                                  </Button>
                                </TableCell>
                              )}
                            </TableRow>
                          )
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
                <Pagination
                  pagination={data?.pagination}
                  onPageChange={(next) => {
                    setSelected(new Set())
                    update({ page: next }, { resetPage: false })
                  }}
                  itemLabel="files"
                />
              </>
            )}
          </section>
        </div>
      )}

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
              destination={{ tree, value: uploadTo, onChange: setUploadTo }}
              onCancel={() => setUploadOpen(false)}
              onUploaded={(asset) => {
                setUploadOpen(false)
                update({ place: uploadTo, q: null, file: asset.id }, {})
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <FolderDialog
        open={folderDialog !== null}
        onOpenChange={(o) => !o && setFolderDialog(null)}
        tree={tree}
        parent={folderDialog === 'new' ? place : undefined}
        folder={folderDialog === 'rename' ? currentFolder : undefined}
        onDone={(saved) =>
          folderDialog === 'new' && go({ language: place.language, folderId: saved.id })
        }
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete the folder “${currentFolder?.name ?? ''}”?`}
        description="Only empty folders can be deleted. Files are never deleted with a folder."
        confirmLabel="Delete folder"
        destructive
        pending={deleteFolder.isPending}
        onConfirm={onDeleteFolder}
      />

      <MoveDialog
        assets={moving}
        tree={tree}
        onOpenChange={(o) => {
          if (!o) {
            setMoving([])
            setSelected(new Set())
          }
        }}
      />

      <MediaDetailSheet
        assetId={selectedId}
        tree={tree}
        onMove={(asset) => setMoving([asset])}
        onOpenChange={(next) => !next && update({ file: null }, { resetPage: false })}
      />
      {where && (
        <span className="sr-only" aria-live="polite">
          Showing {where}
        </span>
      )}
    </>
  )
}
