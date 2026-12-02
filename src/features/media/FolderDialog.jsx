import { useState } from 'react'
import { toast } from 'sonner'
import { ErrorCodes, toApiError } from '@/api/errors'
import { FormField, SubmitButton } from '@/components/form'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { folderNameError, placeLabel, placeToApi } from '@/lib/mediaPlaces'
import { toastApiError } from '@/lib/formErrors'
import { useCreateMediaFolder, useRenameMediaFolder } from './hooks'

const FIELD_CODES = [
  ErrorCodes.FOLDER_EXISTS,
  ErrorCodes.FOLDER_TOO_DEEP,
  ErrorCodes.FOLDER_LANGUAGE_MISMATCH,
  ErrorCodes.VALIDATION_ERROR,
]

/**
 * @param {object} props
 * @param {import('@/api/types').MediaTree | undefined} props.tree
 * @param {import('@/lib/mediaPlaces').MediaPlace} [props.parent] create inside this place
 * @param {import('@/api/types').MediaFolder} [props.folder] rename this folder
 * @param {(folder: import('@/api/types').MediaFolder) => void} [props.onDone]
 * @param {() => void} props.onCancel
 */
function FolderForm({ tree, parent, folder, onDone, onCancel }) {
  const create = useCreateMediaFolder()
  const rename = useRenameMediaFolder()
  const [name, setName] = useState(folder?.name ?? '')
  const [error, setError] = useState('')
  const pending = create.isPending || rename.isPending

  const onSubmit = async (event) => {
    event.preventDefault()
    const problem = folderNameError(name)
    if (problem) return setError(problem)
    try {
      const saved = folder
        ? await rename.mutateAsync({ id: folder.id, name: name.trim() })
        : await create.mutateAsync({
            name: name.trim(),
            ...(parent.folderId
              ? { parentId: parent.folderId }
              : { languageCode: placeToApi(parent).languageCode }),
          })
      toast.success(folder ? 'Folder renamed' : `Folder “${saved.name}” created`)
      onDone?.(saved)
    } catch (err) {
      const apiError = toApiError(err)
      if (FIELD_CODES.includes(apiError.code))
        setError(apiError.details?.[0]?.message ?? apiError.message)
      else toastApiError(err)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormField
        id="folder-name"
        label="Folder name"
        error={error}
        description={parent ? `Inside ${placeLabel(tree, parent)}` : undefined}
      >
        <Input
          value={name}
          maxLength={100}
          autoFocus
          onChange={(e) => {
            setName(e.target.value)
            setError('')
          }}
        />
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <SubmitButton pending={pending}>{folder ? 'Rename folder' : 'Create folder'}</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * New folder inside `parent`, or rename `folder`.
 * @param {object} props
 * @param {boolean} props.open
 * @param {(open: boolean) => void} props.onOpenChange
 * @param {import('@/api/types').MediaTree | undefined} props.tree
 * @param {import('@/lib/mediaPlaces').MediaPlace} [props.parent]
 * @param {import('@/api/types').MediaFolder} [props.folder]
 * @param {(folder: import('@/api/types').MediaFolder) => void} [props.onDone]
 */
export function FolderDialog({ open, onOpenChange, tree, parent, folder, onDone }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{folder ? 'Rename folder' : 'New folder'}</DialogTitle>
          <DialogDescription>
            {folder
              ? 'Files keep their place; only the name changes.'
              : 'Group files, for example by course or module. Folders can hold other folders.'}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <FolderForm
            tree={tree}
            parent={parent}
            folder={folder}
            onCancel={() => onOpenChange(false)}
            onDone={(saved) => {
              onOpenChange(false)
              onDone?.(saved)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
