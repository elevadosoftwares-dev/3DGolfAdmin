import { useState } from 'react'
import { toast } from 'sonner'
import { toApiError } from '@/api/errors'
import { FormField, SubmitButton } from '@/components/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { mapApiError } from '@/lib/formErrors'
import { useCreateRole, useDeleteRole, useUpdateRole } from './hooks'

const BLANK = '__blank'

/**
 * Create a role (blank or copied from another) or rename one.
 * @param {object} props
 * @param {boolean} props.open
 * @param {(open: boolean) => void} props.onOpenChange
 * @param {import('@/api/types').Role | null} [props.role] the role to rename; none = create
 * @param {import('@/api/types').Role | null} [props.copyFrom] preselected role to copy
 * @param {import('@/api/types').Role[]} props.roles staff roles that can be copied
 * @param {(role: import('@/api/types').Role) => void} [props.onDone]
 */
export function RoleFormDialog({ open, onOpenChange, role, copyFrom, roles, onDone }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{role ? `Rename ${role.label}` : 'New role'}</DialogTitle>
          <DialogDescription>
            {role
              ? 'The new name shows everywhere straight away. People keep their access.'
              : 'A role is a set of access levels you give to staff. You can change it any time.'}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <RoleForm
            role={role}
            copyFrom={copyFrom}
            roles={roles}
            onDone={(r) => {
              onOpenChange(false)
              onDone?.(r)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function RoleForm({ role, copyFrom, roles, onDone }) {
  const create = useCreateRole()
  const update = useUpdateRole()
  const pending = create.isPending || update.isPending
  const [label, setLabel] = useState(role?.label ?? (copyFrom ? `${copyFrom.label} (copy)` : ''))
  const [description, setDescription] = useState(role?.description ?? '')
  const [source, setSource] = useState(copyFrom?.name ?? BLANK)
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))
  const [formError, setFormError] = useState('')

  const onSubmit = async (event) => {
    event.preventDefault()
    const name = label.trim()
    if (name.length < 2) {
      setErrors({ label: 'Enter a name of at least 2 characters' })
      return
    }
    setErrors({})
    setFormError('')
    try {
      const body = { label: name, description: description.trim() || null }
      const saved = role
        ? await update.mutateAsync({ name: role.name, ...body })
        : await create.mutateAsync({ ...body, ...(source !== BLANK && { copyFrom: source }) })
      toast.success(role ? 'Role renamed' : `Role “${saved.label}” created`)
      onDone(saved)
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.code === 'ROLE_EXISTS') {
        setErrors({ label: 'A role with this name already exists' })
        return
      }
      const { fieldErrors, formMessage } = mapApiError(err, { fields: ['label', 'description'] })
      setErrors(Object.fromEntries(fieldErrors.map((f) => [f.field, f.message])))
      if (formMessage && !apiError.sessionEnded) setFormError(formMessage)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {formError && (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}
      <FormField id="role-label" label="Name" error={errors.label}>
        <Input
          value={label}
          maxLength={60}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="e.g. Finance team"
          autoFocus
        />
      </FormField>
      <FormField
        id="role-description"
        label="What is this role for?"
        optional
        error={errors.description}
        description="Shown to staff choosing a role for someone."
      >
        <Textarea
          rows={2}
          maxLength={300}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Records payments and checks enrolments"
        />
      </FormField>
      {!role && (
        <FormField
          id="role-source"
          label="Start from"
          description="Copy another role’s access, then adjust it."
        >
          <Select value={source} onValueChange={setSource}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={BLANK}>No access (blank)</SelectItem>
              {roles.map((r) => (
                <SelectItem key={r.name} value={r.name}>
                  Copy of {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={pending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={pending}>{role ? 'Save' : 'Create role'}</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Delete a custom role, moving its people to another staff role first.
 * @param {object} props
 * @param {import('@/api/types').Role | null} props.role
 * @param {(open: boolean) => void} props.onOpenChange
 * @param {import('@/api/types').Role[]} props.targets roles its people can move to
 * @param {() => void} [props.onDone]
 */
export function DeleteRoleDialog({ role, onOpenChange, targets, onDone }) {
  return (
    <Dialog open={Boolean(role)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete “{role?.label}”?</DialogTitle>
          <DialogDescription>
            {role?.userCount
              ? `${role.userCount} ${role.userCount === 1 ? 'person has' : 'people have'} this role. Choose the role they move to; they keep working without signing in again.`
              : 'Nobody has this role. This can’t be undone.'}
          </DialogDescription>
        </DialogHeader>
        {role && (
          <DeleteForm
            role={role}
            targets={targets}
            onDone={() => {
              onOpenChange(false)
              onDone?.()
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function DeleteForm({ role, targets, onDone }) {
  const remove = useDeleteRole()
  const [moveTo, setMoveTo] = useState('')
  const [error, setError] = useState('')
  const needsTarget = role.userCount > 0
  const onSubmit = async (event) => {
    event.preventDefault()
    if (needsTarget && !moveTo) {
      setError('Choose a role')
      return
    }
    try {
      const r = await remove.mutateAsync({
        name: role.name,
        moveTo: needsTarget ? moveTo : undefined,
      })
      toast.success(
        r.moved
          ? `Role deleted. ${r.moved} ${r.moved === 1 ? 'person' : 'people'} moved to ${targets.find((t) => t.name === moveTo)?.label}.`
          : 'Role deleted',
      )
      onDone()
    } catch (err) {
      const apiError = toApiError(err)
      if (!apiError.sessionEnded) setError(apiError.message)
    }
  }
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {needsTarget ? (
        <FormField id="delete-move-to" label="Move them to" error={error || undefined}>
          <Select value={moveTo} onValueChange={setMoveTo}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose a role" />
            </SelectTrigger>
            <SelectContent>
              {targets.map((r) => (
                <SelectItem key={r.name} value={r.name}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
      ) : (
        error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={remove.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={remove.isPending} variant="destructive">
          {needsTarget ? 'Move people and delete' : 'Delete role'}
        </SubmitButton>
      </DialogFooter>
    </form>
  )
}
