import { CloudOff, RotateCw } from 'lucide-react'
import { useAuth } from '@/auth/authContext'
import { Button } from '@/components/ui/button'

/** Shown when the session could not be restored because the server was unreachable. */
export function BootErrorPage() {
  const { bootError, retryBoot, logout } = useAuth()
  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <div role="alert" className="flex max-w-md flex-col items-center gap-3 text-center">
        <CloudOff className="size-10 text-muted-foreground" aria-hidden="true" />
        <h1 className="text-xl font-semibold">We couldn&apos;t load the admin panel</h1>
        <p className="text-muted-foreground">
          {bootError?.message ?? 'Could not reach the server.'}
        </p>
        <div className="mt-2 flex gap-2">
          <Button onClick={retryBoot}>
            <RotateCw aria-hidden="true" /> Try again
          </Button>
          <Button variant="outline" onClick={logout}>
            Log out
          </Button>
        </div>
      </div>
    </main>
  )
}
