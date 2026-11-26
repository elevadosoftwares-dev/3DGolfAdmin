import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Logo } from '@/components/Logo'
import { ThemeToggle } from '@/theme/ThemeToggle'

/**
 * Centered card layout for the public pages, on the dark brand background.
 * @param {{ title: string, description?: import('react').ReactNode, children: import('react').ReactNode, label?: string }} props
 */
export function AuthLayout({ title, description, children, label }) {
  return (
    <main className="relative flex min-h-svh flex-col items-center justify-center bg-sidebar px-4 py-10 text-sidebar-foreground">
      <ThemeToggle className="absolute top-4 right-4 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-sidebar-ring/60 dark:hover:bg-sidebar-accent" />
      <div className="mb-8">
        <Logo label={label} />
      </div>
      <Card className="w-full max-w-md border-t-4 border-t-sidebar-primary">
        <CardHeader>
          <CardTitle>
            <h1 className="text-xl font-semibold">{title}</h1>
          </CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </main>
  )
}
