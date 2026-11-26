import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogOut } from 'lucide-react'
import { ErrorCodes } from '@/api/errors'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ThemeToggle } from '@/theme/ThemeToggle'
import { STUDENT_KEY, useStudentMe } from './hooks'
import { studentLogout, studentSession } from './session'

const isSignedOut = (e) => e?.status === 401 || e?.code === ErrorCodes.UNAUTHENTICATED

/**
 * Header and login guard for the logged-in student pages. Sends the student to log in
 * when there is no session or when any of `errors` says the session has ended.
 * @param {object} props
 * @param {unknown[]} [props.errors] query errors of the page
 * @param {string} [props.className] classes for <main>
 * @param {import('react').ReactNode} props.children
 */
export function StudentShell({ errors = [], className, children }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const hasSession = Boolean(studentSession.get())
  const me = useStudentMe()
  const signedOut = [me.error, ...errors].some(isSignedOut)

  useEffect(() => {
    if (signedOut) {
      studentSession.clear()
      queryClient.removeQueries({ queryKey: STUDENT_KEY })
      navigate('/student/login', { replace: true })
    }
  }, [signedOut, navigate, queryClient])

  if (!hasSession) return <Navigate to="/student/login" replace />

  const logOut = async () => {
    await studentLogout()
    queryClient.removeQueries({ queryKey: STUDENT_KEY })
    navigate('/student/login', { replace: true })
  }

  return (
    <div className="min-h-svh bg-background">
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link
            to="/student/courses"
            className="min-w-0 rounded-md focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/60 focus-visible:outline-none"
            aria-label="My courses"
          >
            <Logo label="Student" />
          </Link>
          <div className="flex items-center gap-1">
            {me.data && (
              <span className="mr-2 hidden text-sm sm:inline">
                {me.data.firstName} {me.data.lastName}
              </span>
            )}
            <ThemeToggle className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" />
            <Button
              variant="ghost"
              size="sm"
              onClick={logOut}
              className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <LogOut aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Log out</span>
            </Button>
          </div>
        </div>
      </header>
      <main className={cn('mx-auto grid max-w-4xl gap-5 px-4 py-6 sm:py-8', className)}>
        {signedOut ? null : children}
      </main>
    </div>
  )
}

/**
 * "← label" link above a page title.
 * @param {{ to: string, children: import('react').ReactNode }} props
 */
export function BackLink({ to, children }) {
  return (
    <Link
      to={to}
      className="touch-target inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" aria-hidden="true" /> {children}
    </Link>
  )
}
