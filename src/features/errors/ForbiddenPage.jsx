import { ShieldX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

/** 403: the user is logged in but lacks the permission for this page. */
export function ForbiddenPage() {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <ShieldX className="size-10 text-destructive" aria-hidden="true" />
      <p className="text-sm font-medium text-muted-foreground">Error 403</p>
      <h1 className="text-2xl font-semibold">You don&apos;t have access to this page</h1>
      <p className="max-w-md text-muted-foreground">
        Your role doesn&apos;t include the permission needed here. Ask an administrator if you think
        you should have access.
      </p>
      <Button asChild className="mt-2">
        <Link to="/">Go to the dashboard</Link>
      </Button>
    </div>
  )
}
