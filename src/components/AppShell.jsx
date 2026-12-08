import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  ChevronsUpDown,
  FileText,
  CircleHelp,
  GraduationCap,
  Banknote,
  Images,
  Languages,
  Type,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  ShieldCheck,
  UserCircle,
  Users,
  ClipboardCheck,
  Library,
  PenLine,
  Award,
  Mail,
  ShoppingCart,
  TicketPercent,
  LifeBuoy,
  BarChart3,
} from 'lucide-react'
import { useAuth, useMe } from '@/auth/authContext'
import { Logo } from '@/components/Logo'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { hasPermission, Permissions, roleLabel } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { ThemeToggle } from '@/theme/ThemeToggle'
import { useSupportSummary } from '@/features/support/hooks'

/** Ghost icon buttons placed on the (always dark) sidebar. */
const SIDEBAR_ICON_BUTTON =
  'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-sidebar-ring/60 dark:hover:bg-sidebar-accent'

/**
 * Menu items; `permission: null` means everyone. Route guards check the same keys.
 * `allCourses`: hidden from staff limited to assigned courses (the API refuses them).
 * `badge`: a count shown next to the label.
 */
const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, permission: null, end: true },
  {
    to: '/support',
    label: 'Support',
    icon: LifeBuoy,
    permission: Permissions.SUPPORT_MANAGE,
    badge: 'support',
  },
  { to: '/courses', label: 'Courses', icon: BookOpen, permission: Permissions.COURSES_READ },
  {
    to: '/enrolments',
    label: 'Enrolments',
    icon: GraduationCap,
    permission: Permissions.ENROLMENTS_READ,
  },
  { to: '/payments', label: 'Payments', icon: Banknote, permission: Permissions.PAYMENTS_READ },
  {
    to: '/orders',
    label: 'Orders',
    icon: ShoppingCart,
    permission: Permissions.PAYMENTS_READ,
    allCourses: true,
  },
  {
    to: '/coupons',
    label: 'Coupons',
    icon: TicketPercent,
    permission: Permissions.PAYMENTS_READ,
    allCourses: true,
  },
  {
    to: '/assessments',
    label: 'Assessments',
    icon: ClipboardCheck,
    permission: Permissions.ASSESSMENTS_READ,
  },
  {
    to: '/question-banks',
    label: 'Question banks',
    icon: Library,
    permission: Permissions.ASSESSMENTS_READ,
  },
  {
    to: '/attempts',
    label: 'Grading',
    icon: PenLine,
    permission: Permissions.ASSESSMENTS_READ,
  },
  {
    to: '/certificates',
    label: 'Certificates',
    icon: Award,
    permission: Permissions.CERTIFICATES_READ,
  },
  { to: '/reports', label: 'Reports', icon: BarChart3, permission: Permissions.REPORTS_READ },
  { to: '/emails', label: 'Emails', icon: Mail, permission: Permissions.NOTIFICATIONS_READ },
  { to: '/media', label: 'Media library', icon: Images, permission: Permissions.COURSES_READ },
  { to: '/pages', label: 'Pages', icon: FileText, permission: Permissions.PAGES_MANAGE },
  { to: '/faqs', label: 'FAQs', icon: CircleHelp, permission: Permissions.PAGES_MANAGE },
  { to: '/users', label: 'Users', icon: Users, permission: Permissions.USERS_READ },
  {
    to: '/roles',
    label: 'Roles & permissions',
    icon: ShieldCheck,
    permission: Permissions.USERS_READ,
  },
  {
    to: '/languages',
    label: 'Languages',
    icon: Languages,
    permission: Permissions.COURSES_READ,
  },
  { to: '/app-text', label: 'App text', icon: Type, permission: Permissions.COURSES_READ },
  { to: '/audit-logs', label: 'Audit log', icon: ScrollText, permission: Permissions.AUDIT_READ },
]

/** @param {{ onNavigate?: () => void }} props */
function SidebarNav({ onNavigate }) {
  const me = useMe()
  const support = useSupportSummary().data
  const badges = { support: support?.open ?? 0 }
  const items = NAV_ITEMS.filter(
    (item) =>
      hasPermission(me, item.permission) && !(item.allCourses && me?.limitedToAssignedCourses),
  )
  return (
    <nav aria-label="Main" className="grid gap-1 px-3">
      {items.map(({ to, label, icon: Icon, end, badge }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
              'focus-visible:ring-[3px] focus-visible:ring-sidebar-ring/60 focus-visible:outline-none',
              isActive && 'bg-sidebar-accent text-sidebar-accent-foreground',
            )
          }
        >
          <Icon className="size-4" aria-hidden="true" />
          <span className="flex-1">{label}</span>
          {badge && badges[badge] > 0 && (
            <span
              className="min-w-5 rounded-full bg-sidebar-primary px-1.5 text-center text-xs font-semibold text-sidebar-primary-foreground tabular-nums"
              aria-label={`${badges[badge]} waiting`}
            >
              {badges[badge]}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

function initials(me) {
  return `${me?.firstName?.[0] ?? ''}${me?.lastName?.[0] ?? ''}`.toUpperCase() || '?'
}

/** The logged-in user's name and role, with My account and Log out. */
function UserMenu({ onNavigate }) {
  const me = useMe()
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    setLoggingOut(true)
    try {
      await logout()
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-auto min-w-0 flex-1 justify-start gap-3 px-3 py-2 text-left text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-sidebar-ring/60 dark:hover:bg-sidebar-accent"
          aria-label={`Account menu for ${me?.firstName} ${me?.lastName}`}
        >
          <Avatar className="size-9 shrink-0" aria-hidden="true">
            {me?.avatarUrl && <AvatarImage src={me.avatarUrl} alt="" />}
            <AvatarFallback className="bg-sidebar-primary font-heading text-sm font-semibold text-sidebar-primary-foreground">
              {initials(me)}
            </AvatarFallback>
          </Avatar>
          <span className="grid min-w-0 flex-1">
            <span className="truncate font-medium">
              {me?.firstName} {me?.lastName}
            </span>
            <span className="truncate text-xs text-sidebar-muted-foreground">
              {roleLabel(me?.role, me?.roleLabel)}
            </span>
          </span>
          <ChevronsUpDown className="size-4 text-sidebar-muted-foreground" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top" className="w-56">
        <DropdownMenuLabel className="grid font-normal">
          <span className="truncate font-medium">
            {me?.firstName} {me?.lastName}
          </span>
          <span className="truncate text-xs text-muted-foreground">{me?.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            onNavigate?.()
            navigate('/account')
          }}
        >
          <UserCircle aria-hidden="true" /> My account
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={handleLogout} disabled={loggingOut}>
          <LogOut aria-hidden="true" /> {loggingOut ? 'Logging out…' : 'Log out'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** @param {{ onNavigate?: () => void }} props */
function SidebarContents({ onNavigate }) {
  return (
    <div className="flex h-full flex-col gap-6 py-4">
      <div className="px-6">
        <Logo />
      </div>
      <div className="flex-1 overflow-y-auto">
        <SidebarNav onNavigate={onNavigate} />
      </div>
      <div className="flex items-center gap-1 border-t border-sidebar-border px-3 pt-3">
        <UserMenu onNavigate={onNavigate} />
        <ThemeToggle side="top" className={SIDEBAR_ICON_BUTTON} />
      </div>
    </div>
  )
}

/** Sidebar layout for logged-in pages. The sidebar becomes a drawer below the `lg` breakpoint. */
export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[16rem_1fr]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      <aside className="hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:block lg:h-screen">
        <SidebarContents />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-72 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Main menu and account</SheetDescription>
          <SidebarContents onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-sidebar-border bg-sidebar px-4 text-sidebar-foreground lg:hidden">
          <Button
            variant="ghost"
            size="icon"
            className={SIDEBAR_ICON_BUTTON}
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
          >
            <Menu aria-hidden="true" />
          </Button>
          <Logo />
          <ThemeToggle className={cn('ml-auto', SIDEBAR_ICON_BUTTON)} />
        </header>
        <main id="main" tabIndex={-1} className="flex-1 px-4 py-6 outline-none md:px-8 md:py-8">
          <div className="mx-auto w-full max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
