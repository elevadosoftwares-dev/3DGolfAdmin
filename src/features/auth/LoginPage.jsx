import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { AlertCircle, Info } from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { useAuth } from '@/auth/authContext'
import { FormField, PasswordInput, SubmitButton } from '@/components/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { emailSchema } from '@/lib/schemas'
import { mapApiError } from '@/lib/formErrors'
import { AuthLayout } from './AuthLayout'

const schema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(200),
})

const REASON_MESSAGES = {
  session: 'Your session has ended. Please log in again.',
  inactive: 'This account has been deactivated. Contact an administrator.',
}

/** Messages for login errors, by code. */
const LOGIN_ERRORS = {
  [ErrorCodes.INVALID_CREDENTIALS]: 'Incorrect email or password',
  [ErrorCodes.RATE_LIMITED]: 'Too many attempts, try again in a few minutes',
  [ErrorCodes.ACCOUNT_INACTIVE]: REASON_MESSAGES.inactive,
}

export function LoginPage() {
  const { login, endReason } = useAuth()
  const [searchParams] = useSearchParams()
  const reason = searchParams.get('reason') ?? endReason
  const [formError, setFormError] = useState(/** @type {string | null} */ (null))

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  const onSubmit = async (values) => {
    setFormError(null)
    try {
      await login(values)
      // <RedirectIfAuthenticated> sends the user to ?next= once logged in.
    } catch (error) {
      const apiError = toApiError(error)
      if (LOGIN_ERRORS[apiError.code]) {
        setFormError(LOGIN_ERRORS[apiError.code])
        return
      }
      const mapped = mapApiError(apiError, { fields: ['email', 'password'] })
      mapped.fieldErrors.forEach(({ field, message }) => setError(field, { message }))
      if (mapped.formMessage) setFormError(mapped.formMessage)
    }
  }

  const notice = !formError && REASON_MESSAGES[reason]

  return (
    <AuthLayout title="Log in" description="Sign in to the 3D Golf admin panel.">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
        {notice && (
          <Alert>
            <Info aria-hidden="true" />
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}
        {formError && (
          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}
        <FormField id="email" label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" autoFocus {...register('email')} />
        </FormField>
        <FormField id="password" label="Password" error={errors.password?.message}>
          <PasswordInput autoComplete="current-password" {...register('password')} />
        </FormField>
        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="touch-target text-sm text-primary underline-offset-4 hover:underline"
          >
            Forgot your password?
          </Link>
        </div>
        <SubmitButton pending={isSubmitting} className="w-full">
          Log in
        </SubmitButton>
      </form>
    </AuthLayout>
  )
}
