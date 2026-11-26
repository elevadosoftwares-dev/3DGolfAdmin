import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CheckCircle2 } from 'lucide-react'
import { useMe } from '@/auth/authContext'
import { FormField, PasswordInput, PasswordRules, SubmitButton } from '@/components/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { handleFormError } from '@/lib/formErrors'
import { emailSchema, passwordSchema } from '@/lib/schemas'
import { useChangeEmail, useChangePassword } from './hooks'

const passwordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(200),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

const emailFormSchema = z.object({
  newEmail: emailSchema,
  password: z.string().min(1, 'Enter your current password').max(200),
})

/** @param {{ message: string | null }} props */
function SuccessAlert({ message }) {
  if (!message) return null
  return (
    <Alert role="status" className="border-primary/40">
      <CheckCircle2 className="text-primary" aria-hidden="true" />
      <AlertDescription className="text-foreground">{message}</AlertDescription>
    </Alert>
  )
}

function ChangePasswordForm() {
  const mutation = useChangePassword()
  const [success, setSuccess] = useState(/** @type {string | null} */ (null))
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(passwordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })
  const newPassword = useWatch({ control, name: 'newPassword' })

  const onSubmit = async ({ currentPassword, newPassword: next }) => {
    setSuccess(null)
    try {
      await mutation.mutateAsync({ currentPassword, newPassword: next })
      reset()
      setSuccess(
        'Your password has been changed. You are still signed in here, and all your other devices have been signed out.',
      )
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: ['currentPassword', 'newPassword'],
        codeFields: { INCORRECT_PASSWORD: 'currentPassword' },
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid max-w-md gap-4">
      <SuccessAlert message={success} />
      <FormField
        id="currentPassword"
        label="Current password"
        error={errors.currentPassword?.message}
      >
        <PasswordInput autoComplete="current-password" {...register('currentPassword')} />
      </FormField>
      <FormField
        id="newPassword"
        label="New password"
        error={errors.newPassword?.message}
        description={<PasswordRules value={newPassword} />}
      >
        <PasswordInput autoComplete="new-password" {...register('newPassword')} />
      </FormField>
      <FormField
        id="confirmPassword"
        label="Confirm new password"
        error={errors.confirmPassword?.message}
      >
        <PasswordInput autoComplete="new-password" {...register('confirmPassword')} />
      </FormField>
      <div>
        <SubmitButton pending={mutation.isPending}>Change password</SubmitButton>
      </div>
    </form>
  )
}

function ChangeEmailForm() {
  const me = useMe()
  const mutation = useChangeEmail()
  const [success, setSuccess] = useState(/** @type {string | null} */ (null))
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(emailFormSchema),
    defaultValues: { newEmail: '', password: '' },
  })

  const onSubmit = async (values) => {
    setSuccess(null)
    try {
      await mutation.mutateAsync(values)
      reset()
      setSuccess(
        `Check your new inbox to confirm. We sent a link to ${values.newEmail}; your email stays ${me?.email} until you open it (valid for 24 hours).`,
      )
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: ['newEmail', 'password'],
        codeFields: {
          INCORRECT_PASSWORD: 'password',
          SAME_EMAIL: 'newEmail',
          EMAIL_TAKEN: 'newEmail',
        },
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid max-w-md gap-4">
      <SuccessAlert message={success} />
      <p className="text-sm">
        Current email: <strong>{me?.email}</strong>
      </p>
      <FormField id="newEmail" label="New email" error={errors.newEmail?.message}>
        <Input type="email" autoComplete="email" {...register('newEmail')} />
      </FormField>
      <FormField
        id="emailPassword"
        label="Current password"
        error={errors.password?.message}
        description="We ask for your password to confirm it's you."
      >
        <PasswordInput autoComplete="current-password" {...register('password')} />
      </FormField>
      <div>
        <SubmitButton pending={mutation.isPending}>Send confirmation link</SubmitButton>
      </div>
    </form>
  )
}

export function SecurityTab() {
  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Change password</h2>
          </CardTitle>
          <CardDescription>
            Changing your password signs out all your other devices.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Change email</h2>
          </CardTitle>
          <CardDescription>
            We&apos;ll send a confirmation link to the new address. Your email changes only after
            you open it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChangeEmailForm />
        </CardContent>
      </Card>
    </div>
  )
}
