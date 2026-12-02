import { useRef, useState } from 'react'
import { Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { toApiError } from '@/api/errors'
import { FormField, SubmitButton } from '@/components/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ANY_MEDIA_ACCEPT, formatBytes, MEDIA_KINDS } from '@/lib/content'
import { decodePlace, placeToApi } from '@/lib/mediaPlaces'
import { useUploadMedia } from './hooks'
import { PlaceSelect } from './PlaceSelect'

const EXTENSIONS = {
  video: ['mp4', 'mov', 'webm', 'm4v'],
  document: ['pdf'],
  caption: ['vtt'],
  image: ['png', 'jpg', 'jpeg', 'webp'],
}

/**
 * Best guess of a file's kind from its name, for the size check before uploading.
 * The API decides from the file content.
 * @param {File} file
 * @returns {import('@/api/types').MediaKind | null}
 */
function guessKind(file) {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  return /** @type {any} */ (
    Object.entries(EXTENSIONS).find(([, list]) => list.includes(ext))?.[0] ?? null
  )
}

/**
 * Choose a file, optionally name it, and upload it with a progress bar.
 * @param {object} props
 * @param {import('@/api/types').MediaKind} [props.kind] only accept this kind
 * @param {(asset: import('@/api/types').MediaAsset) => void} props.onUploaded
 * @param {() => void} [props.onCancel]
 * @param {string} [props.idPrefix]
 * @param {object} [props.destination] where the file is saved in the library
 * @param {import('@/api/types').MediaTree | undefined} props.destination.tree
 * @param {string} props.destination.value encoded place (`es`, `es/<folderId>`, `shared`)
 * @param {(value: string) => void} props.destination.onChange
 * @param {string[]} [props.destination.languages] only offer these languages (and `shared`)
 */
export function UploadForm({ kind, onUploaded, onCancel, idPrefix = 'upload', destination }) {
  const mutation = useUploadMedia()
  const inputRef = useRef(null)
  const abortRef = useRef(null)
  const [file, setFile] = useState(/** @type {File | null} */ (null))
  const [title, setTitle] = useState('')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')

  const rules = kind ? MEDIA_KINDS[kind] : null
  const help = rules
    ? `${rules.types}, up to ${rules.maxMb >= 1024 ? `${rules.maxMb / 1024} GB` : `${rules.maxMb} MB`}.`
    : 'Videos (MP4, MOV, WebM, up to 2 GB), PDFs (50 MB), captions (.vtt, 2 MB) or images (PNG, JPEG, WebP, 10 MB).'

  const pick = (next) => {
    setError('')
    if (!next) return setFile(null)
    const guessed = guessKind(next)
    const limit = MEDIA_KINDS[kind ?? guessed]?.maxMb
    if (kind && guessed && guessed !== kind) {
      setError(`Choose a ${MEDIA_KINDS[kind].types} file.`)
    } else if (limit && next.size > limit * 1024 * 1024) {
      setError(`This file is ${formatBytes(next.size)}. The limit is ${limit} MB.`)
    }
    setFile(next)
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    if (!file) {
      setError('Choose a file to upload.')
      return
    }
    setProgress(0)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const asset = await mutation.mutateAsync({
        file,
        title: title.trim() || undefined,
        kind,
        ...(destination &&
          placeToApi(decodePlace(destination.value) ?? { language: 'shared', folderId: null })),
        onProgress: setProgress,
        signal: controller.signal,
      })
      toast.success(`Uploaded ${asset.title || asset.originalName}`)
      setFile(null)
      setTitle('')
      if (inputRef.current) inputRef.current.value = ''
      onUploaded(asset)
    } catch (err) {
      if (controller.signal.aborted) {
        setError('Upload cancelled.')
        return
      }
      const apiError = toApiError(err)
      if (!apiError.sessionEnded) setError(apiError.message)
    } finally {
      abortRef.current = null
    }
  }

  const uploading = mutation.isPending

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormField id={`${idPrefix}-file`} label="File" description={help}>
        <Input
          ref={inputRef}
          type="file"
          accept={rules?.accept ?? ANY_MEDIA_ACCEPT}
          disabled={uploading}
          onChange={(e) => pick(e.target.files?.[0] ?? null)}
          className="h-auto py-1.5"
        />
      </FormField>
      {file && (
        <p className="text-sm text-muted-foreground wrap-anywhere">
          {file.name} · {formatBytes(file.size)}
        </p>
      )}
      {destination && (
        <FormField
          id={`${idPrefix}-place`}
          label="Save in"
          description="Each language has its own videos and files. Shared files can be used in every language."
        >
          <PlaceSelect
            tree={destination.tree}
            value={destination.value}
            onChange={destination.onChange}
            languages={destination.languages}
            disabled={uploading}
          />
        </FormField>
      )}
      <FormField
        id={`${idPrefix}-title`}
        label="Title"
        optional
        description="Shown in the library. The file name is used if empty."
      >
        <Input
          value={title}
          maxLength={200}
          disabled={uploading}
          onChange={(e) => setTitle(e.target.value)}
        />
      </FormField>

      {uploading && (
        <div className="grid gap-1.5">
          <div
            role="progressbar"
            aria-label="Upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full bg-primary transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {progress < 100 ? `Uploading… ${progress}%` : 'Checking the file…'}
          </p>
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        {uploading ? (
          <Button type="button" variant="outline" onClick={() => abortRef.current?.abort()}>
            <X aria-hidden="true" /> Cancel upload
          </Button>
        ) : (
          onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          )
        )}
        <SubmitButton pending={uploading} disabled={!file}>
          <Upload aria-hidden="true" /> Upload
        </SubmitButton>
      </div>
    </form>
  )
}
