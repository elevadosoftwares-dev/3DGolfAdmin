import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ErrorCodes, toApiError } from '@/api/errors'
import { SubmitButton } from '@/components/form'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { toastApiError } from '@/lib/formErrors'
import {
  decodePlace,
  encodePlace,
  languageLabel,
  languageOf,
  placeLabel,
  placeToApi,
  SHARED,
} from '@/lib/mediaPlaces'
import { useUpdateMedia } from './hooks'
import { PlaceSelect } from './PlaceSelect'

/**
 * @param {{ assets: import('@/api/types').MediaAsset[], tree: import('@/api/types').MediaTree | undefined, onDone: () => void, onCancel: () => void }} props
 */
function MoveForm({ assets, tree, onDone, onCancel }) {
  const mutation = useUpdateMedia()
  const first = assets[0]
  const from = { language: languageOf(first.languageCode), folderId: first.folder?.id ?? null }
  const [value, setValue] = useState(encodePlace(from))
  const [blocked, setBlocked] = useState(
    /** @type {{ name: string, lessons: { courseId: string, courseSlug: string, languageCode: string }[] }[]} */ ([]),
  )
  const target = decodePlace(value) ?? from
  const changesLanguage = assets.some((a) => languageOf(a.languageCode) !== target.language)

  const onSubmit = async (event) => {
    event.preventDefault()
    const failed = []
    let moved = 0
    for (const asset of assets) {
      try {
        await mutation.mutateAsync({ id: asset.id, ...placeToApi(target) })
        moved += 1
      } catch (err) {
        const apiError = toApiError(err)
        if (apiError.code === ErrorCodes.ASSET_LANGUAGE_IN_USE) {
          failed.push({
            name: asset.title || asset.originalName,
            lessons: apiError.data?.lessons ?? [],
          })
        } else {
          toastApiError(err)
          return
        }
      }
    }
    if (moved)
      toast.success(
        `${moved === 1 ? 'File' : `${moved} files`} moved to ${placeLabel(tree, target)}`,
      )
    if (failed.length) setBlocked(failed)
    else onDone()
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor="move-to">Move to</Label>
        <PlaceSelect
          id="move-to"
          tree={tree}
          value={value}
          onChange={(v) => (setValue(v), setBlocked([]))}
        />
      </div>
      {changesLanguage && blocked.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {target.language === SHARED
            ? 'Shared files can be used by lessons in every language.'
            : `The file will belong to ${languageLabel(tree, target.language)}: only ${languageLabel(tree, target.language)} lessons can use it.`}
        </p>
      )}
      {blocked.length > 0 && (
        <Alert variant="destructive">
          <AlertTitle>Some files weren’t moved</AlertTitle>
          <AlertDescription>
            <p>
              Lessons in another language use them. Choose a different file in those lessons first,
              or move it to Shared.
            </p>
            <ul className="mt-2 grid gap-1">
              {blocked.map((b) => (
                <li key={b.name}>
                  <span className="font-medium">{b.name}</span>:{' '}
                  {b.lessons.map((l, i) => (
                    <span key={`${l.courseId}-${l.languageCode}-${i}`}>
                      {i > 0 && ', '}
                      <Link className="underline" to={`/courses/${l.courseId}`}>
                        {l.courseSlug}
                      </Link>{' '}
                      ({languageLabel(tree, l.languageCode)})
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={blocked.length ? onDone : onCancel}>
          {blocked.length ? 'Close' : 'Cancel'}
        </Button>
        <SubmitButton
          pending={mutation.isPending}
          disabled={value === encodePlace(from) && assets.length === 1}
        >
          Move
        </SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Move one or more files to another folder or language.
 * @param {object} props
 * @param {import('@/api/types').MediaAsset[]} props.assets
 * @param {import('@/api/types').MediaTree | undefined} props.tree
 * @param {(open: boolean) => void} props.onOpenChange
 */
export function MoveDialog({ assets, tree, onOpenChange }) {
  const open = assets.length > 0
  const name =
    assets.length === 1
      ? `“${assets[0].title || assets[0].originalName}”`
      : `${assets.length} files`
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Move {name}</DialogTitle>
          <DialogDescription>
            Each language has its own videos and files. Lessons keep using the file wherever it is
            moved.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <MoveForm
            key={assets.map((a) => a.id).join()}
            assets={assets}
            tree={tree}
            onCancel={() => onOpenChange(false)}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
