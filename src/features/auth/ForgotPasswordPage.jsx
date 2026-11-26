import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { MailCheck } from 'lucide-react'
import { AUDIENCES } from './audience'
import { ErrorCodes, toApiError } from '@/api/errors'
import { FormField, SubmitButton } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { handleFormError } from '@/lib/formErrors'
import { emailSchema } from '@/lib/schemas'
import { AuthLayout } from './AuthLayout'

const schema = z.object({ email: emailSchema })

/** The same message is shown whether or not the account exists. */
const SUCCESS_MESSAGE =
  'If an account exists for this email, we have sent instructions to it. The link is valid for 1 hour.'

/** @param {{ audience?: import('./audience').Audience }} props */
export function ForgotPasswordPage({ audience = 'admin' }) {
  const { api, home, label } = AUDIENCES[audience]
  const [sent, setSent] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '' } })

  const onSubmit = async (values) => {
    try {
      await api.forgotPassword(values)
      setSent(true)
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.code === ErrorCodes.RATE_LIMITED) {
        setError('email', { message: 'Too many attempts, try again in a few minutes' })
        return
      }
      handleFormError(apiError, { setError, fields: ['email'] })
    }
  }

  if (sent) {
    return (
      <AuthLayout title="Check your email" label={label}>
        <div role="status" className="flex flex-col items-center gap-3 text-center">
          <MailCheck className="size-8 text-primary" aria-hidden="true" />
          <p>{SUCCESS_MESSAGE}</p>
          <Button asChild variant="outline" className="mt-2">
            <Link to={home.to}>{home.label}</Link>
          </Button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      label={label}
      title="Forgot your password?"
      description="Enter your email and we'll send you a link to choose a new password."
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
        <FormField id="email" label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="email" autoFocus {...register('email')} />
        </FormField>
        <SubmitButton pending={isSubmitting} className="w-full">
          Send reset link
        </SubmitButton>
        <Link
          to={home.to}
          className="touch-target text-center text-sm text-primary underline-offset-4 hover:underline"
        >
          {home.label}
        </Link>
      </form>
    </AuthLayout>
  )
}
