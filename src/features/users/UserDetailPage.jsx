import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  KeyRound,
  LogOut,
  Mail,
  MoreHorizontal,
  Pencil,
  UserCheck,
  UserX,
} from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { useMe } from '@/auth/authContext'
import { usePermission } from '@/auth/usePermission'
import { RoleBadge, StatusBadge } from '@/components/badges'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormattedDate } from '@/components/FormattedDate'
import { PageHeader } from '@/components/PageHeader'
import { ErrorState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { toastApiError } from '@/lib/formErrors'
import { canManageUser, Permissions } from '@/lib/permissions'
import { EditUserDialog } from './EditUserDialog'
import { useUser, useUserAction } from './hooks'
import { UserHistory } from './UserHistory'
import { useRoles } from '@/features/roles/hooks'
import { StudentEnrolments } from '@/features/enrolments/EnrolmentsSection'
import { AnonymiseButton, DownloadDataButton } from './PrivacyActions'
import { StaffCourses } from './StaffCourses'
import { UserSettingsTab } from './UserSettingsTab'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'

/**
 * Confirmation texts for the actions that need one.
 * @type {Record<string, { title: string, confirmLabel: string, destructive?: boolean, description: (user: import('@/api/types').User) => import('react').ReactNode }>}
 */
const CONFIRMS = {
  deactivate: {
    title: 'Deactivate this user?',
    confirmLabel: 'Deactivate',
    destructive: true,
    description: (user) => (
      <>
        <p>
          {user.firstName} {user.lastName} will be{' '}
          <strong>signed out everywhere immediately</strong> and won&apos;t be able to log in until
          the account is activated again.
        </p>
      </>
    ),
  },
  activate: {
    title: 'Activate this user?',
    confirmLabel: 'Activate',
    description: (user) => (
      <p>
        {user.firstName} {user.lastName} will be able to log in again with their existing password.
      </p>
    ),
  },
  'revoke-sessions': {
    title: 'Sign this user out everywhere?',
    confirmLabel: 'Sign out everywhere',
    destructive: true,
    description: (user) => (
      <p>
        Every device {user.firstName} is logged in on will be signed out. The account stays active,
        so they can log in again.
      </p>
    ),
  },
}

const SUCCESS = {
  deactivate: 'User deactivated and signed out everywhere',
  activate: 'User activated',
  'resend-invite': 'Invitation sent',
  'send-password-reset': 'Password reset email sent',
  'revoke-sessions': 'User signed out of all devices',
}

/**
 * The user's profile photo (or initials). Large photos open full size in a new tab.
 * @param {{ user: import('@/api/types').User, className: string, link?: boolean }} props
 */
function UserPhoto({ user, className, link = false }) {
  const initials = `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase() || '?'
  const avatar = (
    <Avatar className={className}>
      {user.avatarUrl && (
        <AvatarImage
          src={user.avatarUrl}
          alt={`Profile photo of ${user.firstName} ${user.lastName}`}
        />
      )}
      <AvatarFallback className="bg-primary font-heading font-semibold text-primary-foreground">
        {initials}
      </AvatarFallback>
    </Avatar>
  )
  if (!link || !user.avatarUrl) return avatar
  return (
    <a
      href={user.avatarUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      aria-label="Open the profile photo full size"
    >
      {avatar}
    </a>
  )
}

/** @param {{ label: string, children: import('react').ReactNode }} props */
function Detail({ label, children }) {
  return (
    <div className="grid min-w-0 gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  )
}

export function UserDetailPage() {
  const { data: roles } = useRoles()
  const { id } = useParams()
  const me = useMe()
  const canReadAudit = usePermission(Permissions.AUDIT_READ)
  const canReadEnrolments = usePermission(Permissions.ENROLMENTS_READ)
  const canHandleSupport = usePermission(Permissions.SUPPORT_MANAGE)
  const { data: user, isPending, isError, error, refetch } = useUser(id)
  const action = useUserAction(id)
  const [editOpen, setEditOpen] = useState(false)
  const [confirm, setConfirm] = useState(/** @type {string | null} */ (null))

  if (isPending) {
    return (
      <div className="grid gap-4" aria-busy="true" aria-label="Loading user">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }
  if (isError) {
    const apiError = toApiError(error)
    if (apiError.code === ErrorCodes.NOT_FOUND || apiError.code === ErrorCodes.VALIDATION_ERROR) {
      return <NotFoundPage />
    }
    return <ErrorState error={error} onRetry={() => refetch()} title="Could not load this user" />
  }

  const isSelf = me?.id === user.id
  // An account closed on request keeps its records but can't be changed any more.
  const closed = Boolean(user.anonymisedAt)
  const canManage = canManageUser(me, user, roles) && !closed
  const canChangeStatus = canManage && !isSelf
  const showCourses = canReadEnrolments && user.role === 'student'
  const showStaffCourses = user.role !== 'student' && user.role !== 'admin'
  const showPrivacy = user.role === 'student' && canManageUser(me, user, roles)

  const run = async (name) => {
    try {
      await action.mutateAsync(name)
      toast.success(SUCCESS[name])
    } catch (err) {
      toastApiError(err)
      throw err
    }
  }

  const confirmConfig = confirm ? CONFIRMS[confirm] : null

  const menuItems = [
    user.status === 'pending' && { key: 'resend-invite', label: 'Resend invitation', icon: Mail },
    user.status === 'active' && {
      key: 'send-password-reset',
      label: 'Send password reset',
      icon: KeyRound,
    },
    !isSelf && {
      key: 'revoke-sessions',
      label: 'Sign out everywhere',
      icon: LogOut,
      confirm: true,
    },
  ].filter(Boolean)

  return (
    <>
      <Link
        to="/users"
        className="mb-4 inline-flex min-h-10 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Back to users
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <UserPhoto user={user} className="size-10 text-sm" />
            {user.firstName} {user.lastName}
            {closed ? (
              <Badge variant="secondary">Data deleted</Badge>
            ) : (
              <StatusBadge status={user.status} />
            )}
            {isSelf && <span className="text-base font-normal text-muted-foreground">(you)</span>}
          </span>
        }
        description={
          closed ? (
            <>
              Personal data deleted on <FormattedDate value={user.anonymisedAt} />. Learning and
              payment records are kept without it.
            </>
          ) : (
            user.email
          )
        }
        actions={
          canManage && (
            <>
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil aria-hidden="true" /> Edit
              </Button>
              {canChangeStatus &&
                (user.status === 'inactive' ? (
                  <Button variant="outline" onClick={() => setConfirm('activate')}>
                    <UserCheck aria-hidden="true" /> Activate
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => setConfirm('deactivate')}>
                    <UserX aria-hidden="true" /> Deactivate
                  </Button>
                ))}
              {menuItems.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="More actions"
                      disabled={action.isPending}
                    >
                      <MoreHorizontal aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {menuItems.map((item, index) => (
                      <div key={item.key}>
                        {item.confirm && index > 0 && <DropdownMenuSeparator />}
                        <DropdownMenuItem
                          disabled={action.isPending}
                          onSelect={() =>
                            item.confirm ? setConfirm(item.key) : run(item.key).catch(() => {})
                          }
                        >
                          <item.icon aria-hidden="true" /> {item.label}
                        </DropdownMenuItem>
                      </div>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </>
          )
        }
      />

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          {showCourses && <TabsTrigger value="courses">Courses</TabsTrigger>}
          {showStaffCourses && <TabsTrigger value="assigned">Assigned courses</TabsTrigger>}
          {!closed && <TabsTrigger value="settings">Settings</TabsTrigger>}
          {canReadAudit && <TabsTrigger value="history">History</TabsTrigger>}
        </TabsList>
        <TabsContent value="profile" className="mt-4">
          <Card>
            <CardContent className="grid gap-6 sm:grid-cols-[auto_1fr]">
              <div className="grid justify-items-center gap-2 self-start">
                <UserPhoto user={user} className="size-28 text-2xl" link />
                <span className="text-sm text-muted-foreground">
                  {user.avatarUrl ? 'Profile photo' : 'No profile photo'}
                </span>
              </div>
              <div className="min-w-0">
                <dl className="grid gap-5 sm:grid-cols-2">
                  <Detail label="First name">{user.firstName}</Detail>
                  <Detail label="Last name">{user.lastName}</Detail>
                  <Detail label="Email">
                    {user.email}{' '}
                    <span className="text-sm text-muted-foreground">
                      ({user.emailVerified ? 'verified' : 'not verified'})
                    </span>
                  </Detail>
                  <Detail label="Phone">
                    {user.phone || <span className="text-muted-foreground">Not set</span>}
                  </Detail>
                  <Detail label="Role">
                    <RoleBadge role={user.role} label={user.roleLabel} />
                  </Detail>
                  <Detail label="Status">
                    <StatusBadge status={user.status} />
                  </Detail>
                  <Detail label="Last login">
                    <FormattedDate value={user.lastLoginAt} fallback="Never" />
                  </Detail>
                  <Detail label="Created">
                    <FormattedDate value={user.createdAt} />
                  </Detail>
                  <Detail label="Last updated">
                    <FormattedDate value={user.updatedAt} />
                  </Detail>
                </dl>
                {!canManage && user.role === 'admin' && <AdminOnlyNote />}
              </div>
            </CardContent>
          </Card>
          {showPrivacy && (
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-base">Personal data</CardTitle>
                <CardDescription>
                  {closed
                    ? 'This student’s personal data was deleted at their request.'
                    : 'For data requests: download a copy of everything stored about this student, or delete their personal data if they ask you to close their account.'}{' '}
                  {canHandleSupport && (
                    <Link
                      to={`/support?status=active&q=${encodeURIComponent(user.email)}`}
                      className="text-primary underline-offset-4 hover:underline"
                    >
                      Their help requests
                    </Link>
                  )}
                </CardDescription>
              </CardHeader>
              {!closed && (
                <CardContent className="flex flex-wrap gap-2">
                  <DownloadDataButton userId={user.id} />
                  <AnonymiseButton
                    user={{
                      id: user.id,
                      email: user.email,
                      name: `${user.firstName} ${user.lastName}`.trim(),
                    }}
                  />
                </CardContent>
              )}
            </Card>
          )}
        </TabsContent>
        {showCourses && (
          <TabsContent value="courses" className="mt-4">
            <StudentEnrolments student={user} />
          </TabsContent>
        )}
        {showStaffCourses && (
          <TabsContent value="assigned" className="mt-4">
            <StaffCourses user={user} canManage={canManage} />
          </TabsContent>
        )}
        {!closed && (
          <TabsContent value="settings" className="mt-4">
            <UserSettingsTab
              user={user}
              onSignOutEverywhere={
                canManage && !isSelf ? () => setConfirm('revoke-sessions') : undefined
              }
            />
          </TabsContent>
        )}
        {canReadAudit && (
          <TabsContent value="history" className="mt-4">
            <UserHistory userId={user.id} />
          </TabsContent>
        )}
      </Tabs>

      {canManage && <EditUserDialog user={user} open={editOpen} onOpenChange={setEditOpen} />}
      {confirmConfig && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setConfirm(null)}
          title={confirmConfig.title}
          description={confirmConfig.description(user)}
          confirmLabel={confirmConfig.confirmLabel}
          destructive={confirmConfig.destructive}
          pending={action.isPending}
          onConfirm={() => run(confirm)}
        />
      )}
    </>
  )
}

/** Explain why actions are hidden on admin accounts for non-admin managers. */
function AdminOnlyNote() {
  const canManageUsers = usePermission(Permissions.USERS_MANAGE)
  if (!canManageUsers) return null
  return (
    <p className="mt-6 text-sm text-muted-foreground">Only admins can change admin accounts.</p>
  )
}
