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
import { emailSchema, nameSchema, phoneSchema } from '@/lib/schemas'
import { useInviteUser } from './hooks'
import { useRoles } from '@/features/roles/hooks'
import { RoleSelect } from './RoleSelect'
import { roleHint } from './utils'

const schema = z.object({
  email: emailSchema,
  firstName: nameSchema('first name'),
  lastName: nameSchema('last name'),
  phone: phoneSchema,
  role: z.string().min(1, 'Choose a role'),
})
const FIELDS = ['email', 'firstName', 'lastName', 'phone', 'role']

/** @param {{ onDone: () => void }} props */
function InviteForm({ onDone }) {
  const me = useMe()
  const { data: roles = [] } = useRoles()
  const allowed = assignableRoles(me, roles).map((r) => r.name)
  const mutation = useInviteUser()
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', firstName: '', lastName: '', phone: '', role: 'instructor' },
  })
  const roleValue = useWatch({ control, name: 'role' })

  const onSubmit = async ({ phone, ...values }) => {
    try {
      const user = await mutation.mutateAsync({ ...values, ...(phone ? { phone } : {}) })
      toast.success(`Invitation sent to ${user.email}`)
      onDone()
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: FIELDS,
        codeFields: { EMAIL_TAKEN: 'email', ROLE_TOO_POWERFUL: 'role', INVALID_ROLE: 'role' },
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <FormField id="invite-email" label="Email" error={errors.email?.message}>
        <Input type="email" autoComplete="off" {...register('email')} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="invite-firstName" label="First name" error={errors.firstName?.message}>
          <Input autoComplete="off" {...register('firstName')} />
        </FormField>
        <FormField id="invite-lastName" label="Last name" error={errors.lastName?.message}>
          <Input autoComplete="off" {...register('lastName')} />
        </FormField>
      </div>
      <FormField id="invite-phone" label="Phone" optional error={errors.phone?.message}>
        <Input type="tel" autoComplete="off" {...register('phone')} />
      </FormField>
      <FormField
        id="invite-role"
        label="Role"
        error={errors.role?.message}
        description={roleHint(roles, roleValue, allowed)}
      >
        <RoleSelect control={control} name="role" roles={roles} allowed={allowed} />
      </FormField>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>Send invitation</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * @param {{ open: boolean, onOpenChange: (open: boolean) => void }} props
 */
export function InviteUserDialog({ open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Invite user</DialogTitle>
          <DialogDescription>
            They will get an email with a link to set their password. The link is valid for 7 days.
          </DialogDescription>
        </DialogHeader>
        {/* Content unmounts when closed, so the form starts empty each time. */}
        <InviteForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}
