import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, FolderInput, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorCodes, toApiError } from '@/api/errors'
import { Can } from '@/auth/Can'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormattedDate } from '@/components/FormattedDate'
import { FormField, SubmitButton } from '@/components/form'
import { ErrorState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { formatBytes, MEDIA_KINDS } from '@/lib/content'
import { toastApiError } from '@/lib/formErrors'
import { languageLabel, languageOf, placeLabel } from '@/lib/mediaPlaces'
import { Permissions } from '@/lib/permissions'
import { usePermission } from '@/auth/usePermission'
import { AssetPreview } from './AssetPreview'
import { useDeleteMedia, useMediaAsset, useUpdateMedia } from './hooks'

const USED_AS = { video: 'Video', document: 'PDF', resource: 'Resource', caption: 'Captions' }

/** @param {{ asset: import('@/api/types').MediaAssetDetail }} props */
function RenameForm({ asset }) {
  const mutation = useUpdateMedia()
  const [title, setTitle] = useState(asset.title ?? '')
  const changed = title.trim() !== (asset.title ?? '')

  const onSubmit = async (event) => {
    event.preventDefault()
    try {
      await mutation.mutateAsync({ id: asset.id, title: title.trim() || null })
      toast.success('File renamed')
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-2">
      <FormField
        id="media-title"
        label="Title"
        description="Leave empty to show the file name. Renaming does not change published versions."
      >
        <Input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
      </FormField>
      <div>
        <SubmitButton size="sm" pending={mutation.isPending} disabled={!changed}>
          Save title
        </SubmitButton>
      </div>
    </form>
  )
}

/** @param {{ usage: import('@/api/types').MediaUsage, tree?: import('@/api/types').MediaTree }} props */
function Usage({ usage, tree }) {
  const empty =
    usage.lessons.length === 0 && usage.courseCovers.length === 0 && usage.publishedVersions === 0
  if (empty) return <p className="text-sm text-muted-foreground">Not used by any course.</p>
  return (
    <ul className="grid gap-1.5 text-sm">
      {usage.courseCovers.map((c) => (
        <li key={`cover-${c.courseId}`}>
          Cover image of{' '}
          <Link className="touch-target text-primary hover:underline" to={`/courses/${c.courseId}`}>
            {c.courseSlug}
          </Link>
        </li>
      ))}
      {usage.lessons.map((l) => (
        <li key={`${l.lessonId}-${l.languageCode}-${l.usedAs}`}>
          {USED_AS[l.usedAs] ?? l.usedAs} in a lesson of{' '}
          <Link className="touch-target text-primary hover:underline" to={`/courses/${l.courseId}`}>
            {l.courseSlug}
          </Link>{' '}
          <span className="text-muted-foreground">
            ({languageLabel(tree, l.languageCode)} draft
            {l.captionLanguageCode && `, ${languageLabel(tree, l.captionLanguageCode)} subtitles`})
          </span>
        </li>
      ))}
      {usage.publishedVersions > 0 && (
        <li>
          Part of {usage.publishedVersions} published course version
          {usage.publishedVersions === 1 ? '' : 's'}
        </li>
      )}
    </ul>
  )
}

/**
 * Details of one file: preview, title, where it is in the library and where it is used,
 * move, delete.
 * @param {{ assetId: string | null, onOpenChange: (open: boolean) => void, tree?: import('@/api/types').MediaTree, onMove?: (asset: import('@/api/types').MediaAsset) => void }} props
 */
export function MediaDetailSheet({ assetId, onOpenChange, tree, onMove }) {
  const { data: asset, isPending, isError, error, refetch } = useMediaAsset(assetId)
  const canManage = usePermission(Permissions.COURSES_MANAGE)
  const deletion = useDeleteMedia()
  const [confirmOpen, setConfirmOpen] = useState(false)

  const onDelete = async () => {
    try {
      await deletion.mutateAsync(assetId)
      toast.success('File deleted')
      onOpenChange(false)
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.code === ErrorCodes.ASSET_IN_USE) {
        toast.error('This file is in use. Remove it from the courses listed first.')
        refetch()
      } else {
        toastApiError(err)
      }
      throw err
    }
  }

  return (
    <Sheet open={Boolean(assetId)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="pr-8 wrap-anywhere">
            {asset ? asset.title || asset.originalName : 'File'}
          </SheetTitle>
          <SheetDescription>
            {asset ? `${MEDIA_KINDS[asset.kind]?.label} · ${formatBytes(asset.sizeBytes)}` : ' '}
          </SheetDescription>
        </SheetHeader>
        <div className="grid gap-6 px-4 pb-6">
          {isPending ? (
            <Skeleton className="aspect-video w-full" />
          ) : isError ? (
            <ErrorState error={error} onRetry={() => refetch()} title="Could not load the file" />
          ) : (
            <>
              <AssetPreview asset={asset} />
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                <dt className="text-muted-foreground">Saved in</dt>
                <dd className="min-w-0 wrap-anywhere">
                  {placeLabel(tree, {
                    language: languageOf(asset.languageCode),
                    folderId: asset.folder?.id ?? null,
                  })}
                </dd>
                <dt className="text-muted-foreground">File name</dt>
                <dd className="min-w-0 wrap-anywhere">{asset.originalName}</dd>
                <dt className="text-muted-foreground">Type</dt>
                <dd>{asset.mimeType}</dd>
                <dt className="text-muted-foreground">Uploaded</dt>
                <dd>
                  <FormattedDate value={asset.createdAt} />
                  {asset.uploadedBy && ` by ${asset.uploadedBy.name}`}
                </dd>
              </dl>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" asChild>
                  <a href={asset.url} target="_blank" rel="noreferrer" download>
                    <Download aria-hidden="true" /> Open file
                  </a>
                </Button>
                {canManage && onMove && (
                  <Button variant="outline" size="sm" onClick={() => onMove(asset)}>
                    <FolderInput aria-hidden="true" /> Move
                  </Button>
                )}
              </div>
              {canManage && <RenameForm key={asset.id} asset={asset} />}
              <section className="grid gap-2">
                <h3 className="font-medium">Where it is used</h3>
                <Usage usage={asset.usage} tree={tree} />
              </section>
              <Can permission={Permissions.COURSES_MANAGE}>
                <div className="border-t pt-4">
                  <Button variant="destructive" size="sm" onClick={() => setConfirmOpen(true)}>
                    <Trash2 aria-hidden="true" /> Delete file
                  </Button>
                </div>
              </Can>
            </>
          )}
        </div>
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Delete this file?"
          description="The file is removed from storage. Files used by a course draft or a published version cannot be deleted."
          confirmLabel="Delete file"
          destructive
          pending={deletion.isPending}
          onConfirm={onDelete}
        />
      </SheetContent>
    </Sheet>
  )
}
