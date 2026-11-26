import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AuthLayout } from './AuthLayout'

/**
 * `/student`: where student email links land until the student app exists.
 * `?done=password` is shown after a student sets or resets their password.
 */
export function StudentHomePage() {
  const [searchParams] = useSearchParams()
  const done = searchParams.get('done') === 'password'

  return (
    <AuthLayout
      label="Student"
      title={done ? 'Your password is set' : '3D Golf student account'}
      description={
        done
          ? undefined
          : 'Emails about your account (invitations, password resets and confirmations) open here.'
      }
    >
      <div className="grid gap-4 text-sm">
        {done && (
          <p role="status" className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            Your account is ready. Use your email address and this password to log in.
          </p>
        )}
        <p className="flex items-start gap-2 text-muted-foreground">
          <Smartphone className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          The 3D Golf learning app is coming soon. You&rsquo;ll take your courses and assessments
          there.
        </p>
        <Button asChild className="w-full">
          <Link to="/student/login">Log in to see your courses</Link>
        </Button>
        <Link
          to="/student/forgot-password"
          className="touch-target w-fit justify-self-center text-primary underline-offset-4 hover:underline"
        >
          Forgot your password?
        </Link>
      </div>
    </AuthLayout>
  )
}
