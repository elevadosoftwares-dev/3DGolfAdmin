import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ErrorCodes, toApiError } from '@/api/errors'
import { FormField, PasswordInput, SubmitButton } from '@/components/form'
import { Input } from '@/components/ui/input'
import { AuthLayout } from '@/features/auth/AuthLayout'
import { STUDENT_KEY } from './hooks'
import { studentLogin, studentSession } from './session'

/** `/student/login`: students sign in with the student API to see their courses. */
export function StudentLoginPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(/** @type {string | null} */ (null))
  const [pending, setPending] = useState(false)

  if (studentSession.get()) return <Navigate to="/student/courses" replace />

  const onSubmit = async (event) => {
    event.preventDefault()
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setPending(true)
    setError(null)
    try {
      await studentLogin({ email: email.trim(), password })
      queryClient.removeQueries({ queryKey: STUDENT_KEY })
      navigate('/student/courses', { replace: true })
    } catch (err) {
      const apiError = toApiError(err)
      setError(
        apiError.code === ErrorCodes.INVALID_CREDENTIALS
          ? 'That email and password don’t match a student account.'
          : apiError.code === ErrorCodes.RATE_LIMITED
            ? 'Too many attempts, try again in a few minutes.'
            : apiError.message,
      )
      setPending(false)
    }
  }

  return (
    <AuthLayout
      label="Student"
      title="Log in"
      description="See your courses, how long your access lasts and what’s left to do."
    >
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <FormField id="student-email" label="Email">
          <Input
            type="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>
        <FormField id="student-password" label="Password">
          <PasswordInput
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <SubmitButton pending={pending} className="w-full">
          Log in
        </SubmitButton>
        <Link
          to="/student/forgot-password"
          className="touch-target text-center text-sm text-primary underline-offset-4 hover:underline"
        >
          Forgot your password?
        </Link>
      </form>
    </AuthLayout>
  )
}
