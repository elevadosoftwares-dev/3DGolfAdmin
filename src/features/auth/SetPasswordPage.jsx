import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ErrorCodes, toApiError } from '@/api/errors'
import { FormField, PasswordInput, PasswordRules, SubmitButton } from '@/components/form'
import { handleFormError } from '@/lib/formErrors'
import { newPasswordSchema } from '@/lib/schemas'
import { ADMIN_LINKS } from './audience'
import { AuthLayout } from './AuthLayout'
import { InvalidLink } from './InvalidLink'

const schema = newPasswordSchema('password')

const MODES = (() => {
  const a = ADMIN_LINKS
  return {
    reset: {
      title: 'Choose a new password',
      description:
        'You will be signed out of every device, then you can log in with the new password.',
      submit: 'Update password',
      request: a.api.resetPassword,
      invalid: {
        actionLabel: 'Request a new reset link',
        actionTo: a.forgotPath,
        hint: 'Reset links are valid for 1 hour and can be used once.',
      },
    },
    invite: {
      title: 'Set up your account',
      description: `Choose a password to activate your ${a.accountName}.`,
      submit: 'Set password',
      request: a.api.acceptInvite,
      invalid: {
        actionLabel: 'Go to login',
        actionTo: a.home.to,
        hint: 'Invitations are valid for 7 days. Ask 3D Golf to resend your invitation.',
      },
    },
  }
})()

/**
 * `/reset-password?token=` and `/accept-invite?token=`.
 * @param {{ mode: 'reset' | 'invite' }} props
 */
export function SetPasswordPage({ mode }) {
  const config = MODES[mode]
  const { home, afterPassword, label } = ADMIN_LINKS
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const navigate = useNavigate()
  const [invalidMessage, setInvalidMessage] = useState(/** @type {string | null} */ (null))

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirmPassword: '' },
  })
  const password = useWatch({ control, name: 'password' })

  if (!token || invalidMessage !== null) {
    return (
      <AuthLayout title={config.title} label={label}>
        <InvalidLink message={invalidMessage || undefined} back={home} {...config.invalid} />
      </AuthLayout>
    )
  }

  const onSubmit = async ({ password: value }) => {
    try {
      const result = await config.request({ token, password: value })
      toast.success(result.message)
      navigate(afterPassword, { replace: true })
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.code === ErrorCodes.INVALID_TOKEN) {
        setInvalidMessage(apiError.message)
        return
      }
      if (apiError.code === ErrorCodes.RATE_LIMITED) {
        toast.error('Too many attempts, try again in a few minutes')
        return
      }
      handleFormError(apiError, { setError, fields: ['password'] })
    }
  }

  return (
    <AuthLayout title={config.title} description={config.description} label={label}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
        <FormField
          id="password"
          label="New password"
          error={errors.password?.message}
          description={<PasswordRules value={password} />}
        >
          <PasswordInput autoComplete="new-password" autoFocus {...register('password')} />
        </FormField>
        <FormField
          id="confirmPassword"
          label="Confirm new password"
          error={errors.confirmPassword?.message}
        >
          <PasswordInput autoComplete="new-password" {...register('confirmPassword')} />
        </FormField>
        <SubmitButton pending={isSubmitting} className="w-full">
          {config.submit}
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
