import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useMe } from '@/auth/authContext'
import { FormField, SubmitButton } from '@/components/form'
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
import { handleFormError } from '@/lib/formErrors'
import { assignableRoles } from '@/lib/permissions'
import { nameSchema, phoneSchema } from '@/lib/schemas'
import { useUpdateUser } from './hooks'
import { useRoles } from '@/features/roles/hooks'
import { RoleSelect } from './RoleSelect'
import { changedUserFields, roleHint } from './utils'

const schema = z.object({
  firstName: nameSchema('first name'),
  lastName: nameSchema('last name'),
  phone: phoneSchema,
  role: z.string().min(1, 'Choose a role'),
})
const FIELDS = ['firstName', 'lastName', 'phone', 'role']

/** @param {{ user: import('@/api/types').User, onDone: () => void }} props */
function EditForm({ user, onDone }) {
  const me = useMe()
  const isSelf = me?.id === user.id
  const mutation = useUpdateUser(user.id)
  const { data: roles = [] } = useRoles()
  const allowed = assignableRoles(me, roles).map((r) => r.name)
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone ?? '',
      role: user.role,
    },
  })
  const roleValue = useWatch({ control, name: 'role' })

  const onSubmit = async (values) => {
    const changes = changedUserFields(user, values)
    if (isSelf) delete changes.role
    if (Object.keys(changes).length === 0) {
      toast.info('No changes to save')
      onDone()
      return
    }
    try {
      await mutation.mutateAsync(changes)
      toast.success('User updated')
      onDone()
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: FIELDS,
        codeFields: {
          CANNOT_CHANGE_OWN_ROLE: 'role',
          ROLE_TOO_POWERFUL: 'role',
          INVALID_ROLE: 'role',
        },
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="edit-firstName" label="First name" error={errors.firstName?.message}>
          <Input autoComplete="off" {...register('firstName')} />
        </FormField>
        <FormField id="edit-lastName" label="Last name" error={errors.lastName?.message}>
          <Input autoComplete="off" {...register('lastName')} />
        </FormField>
      </div>
      <FormField
        id="edit-phone"
        label="Phone"
        optional
        error={errors.phone?.message}
        description="Leave empty to remove the phone number."
      >
        <Input type="tel" autoComplete="off" {...register('phone')} />
      </FormField>
      <FormField
        id="edit-role"
        label="Role"
        error={errors.role?.message}
        description={
          isSelf ? 'You cannot change your own role.' : roleHint(roles, roleValue, allowed)
        }
      >
        <RoleSelect
          control={control}
          name="role"
          roles={roles}
          allowed={allowed}
          disabled={isSelf}
        />
      </FormField>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>Save changes</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * @param {{ user: import('@/api/types').User, open: boolean, onOpenChange: (open: boolean) => void }} props
 */
export function EditUserDialog({ user, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit user</DialogTitle>
          <DialogDescription>{user.email}</DialogDescription>
        </DialogHeader>
        <EditForm user={user} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}
