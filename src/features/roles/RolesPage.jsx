import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Copy,
  Crown,
  GraduationCap,
  Info,
  LayoutGrid,
  Pencil,
  Plus,
  Rows3,
  Trash2,
  Users,
} from 'lucide-react'
import { useMe } from '@/auth/authContext'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { SubmitButton } from '@/components/form'
import { PageHeader } from '@/components/PageHeader'
import { ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning'
import { useUrlParams } from '@/hooks/useUrlParams'
import { accessCount, describeChanges, levelLabel } from '@/lib/access'
import { toastApiError } from '@/lib/formErrors'
import { isAdmin, Permissions } from '@/lib/permissions'
import { cn } from '@/lib/utils'
import { AccessEditor } from './AccessEditor'
import { CourseScopeSetting } from './CourseScopeSetting'
import { CompareRoles } from './CompareRoles'
import { DeleteRoleDialog, RoleFormDialog } from './RoleDialogs'
import {
  samePermissions,
  usePermissionList,
  useRoleAreas,
  useRoles,
  useSetRolePermissions,
} from './hooks'

const people = (n) => `${n} ${n === 1 ? 'person' : 'people'}`

/** @param {{ role: import('@/api/types').Role }} props */
function RoleBadges({ role }) {
  return (
    <>
      {role.fullAccess && (
        <Badge className="gap-1">
          <Crown className="size-3" aria-hidden="true" /> Full access
        </Badge>
      )}
      {role.portal === 'app' && (
        <Badge variant="secondary" className="gap-1">
          <GraduationCap className="size-3" aria-hidden="true" /> Student app
        </Badge>
      )}
      {role.courseScope === 'assigned' && role.portal === 'admin' && (
        <Badge variant="secondary" className="font-normal">
          Assigned courses only
        </Badge>
      )}
      {role.isSystem ? (
        <Badge variant="outline" className="font-normal text-muted-foreground">
          Built-in
        </Badge>
      ) : (
        <Badge variant="outline" className="font-normal text-muted-foreground">
          Custom
        </Badge>
      )}
    </>
  )
}

/**
 * The role list (a column on large screens, a picker on small ones).
 * @param {{ roles: import('@/api/types').Role[], areas: import('@/lib/access').AccessArea[], selected: string, onSelect: (name: string) => void, dirty: (r: import('@/api/types').Role) => boolean }} props
 */
function RoleList({ roles, areas, selected, onSelect, dirty }) {
  const total = areas.filter((a) => a.available !== false)
  return (
    <>
      <div className="lg:hidden">
        <Select value={selected} onValueChange={onSelect}>
          <SelectTrigger className="w-full" aria-label="Role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {roles.map((r) => (
              <SelectItem key={r.name} value={r.name}>
                {r.label} · {people(r.userCount)}
                {dirty(r) ? ' · unsaved' : ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <nav aria-label="Roles" className="hidden lg:block">
        <ul className="grid gap-2">
          {roles.map((r) => {
            const active = r.name === selected
            const count = r.fullAccess ? total.length : accessCount(total, r.permissions)
            return (
              <li key={r.name}>
                <button
                  type="button"
                  onClick={() => onSelect(r.name)}
                  aria-current={active ? 'true' : undefined}
                  className={cn(
                    'grid w-full gap-1 rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    active && 'border-primary bg-primary/5 ring-1 ring-primary',
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{r.label}</span>
                    {dirty(r) && <span className="text-xs font-medium text-warning">Unsaved</span>}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Users className="size-3" aria-hidden="true" /> {people(r.userCount)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {r.portal === 'app' ? 'Student app' : `${count} of ${total.length} areas`}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}

/** `/roles`: staff roles and what each may do, as access levels per area. */
export function RolesPage() {
  const me = useMe()
  const canEdit = usePermission(Permissions.ROLES_MANAGE)
  const canSeeUsers = usePermission(Permissions.USERS_READ)
  const rolesQuery = useRoles()
  const areasQuery = useRoleAreas()
  const permissionsQuery = usePermissionList()
  const save = useSetRolePermissions()
  const { get, update } = useUrlParams()
  /** Unsaved edits per role name. */
  const [drafts, setDrafts] = useState(/** @type {Record<string, string[]>} */ ({}))
  const [creating, setCreating] = useState(/** @type {{ copyFrom: any } | null} */ (null))
  const [renaming, setRenaming] = useState(false)
  const [deleting, setDeleting] = useState(/** @type {import('@/api/types').Role | null} */ (null))

  const roles = rolesQuery.data ?? []
  const isDirty = (role) =>
    Boolean(drafts[role.name]) && !samePermissions(drafts[role.name], role.permissions)
  const anyDirty = roles.some(isDirty)
  const blocker = useUnsavedChangesWarning(anyDirty)

  const loading = rolesQuery.isPending || areasQuery.isPending || permissionsQuery.isPending
  const failed = rolesQuery.isError || areasQuery.isError || permissionsQuery.isError
  if (loading || failed) {
    return (
      <>
        <PageHeader title="Roles & permissions" />
        {failed ? (
          <ErrorState
            error={rolesQuery.error ?? areasQuery.error ?? permissionsQuery.error}
            onRetry={() => {
              rolesQuery.refetch()
              areasQuery.refetch()
              permissionsQuery.refetch()
            }}
            title="Could not load roles"
          />
        ) : (
          <div
            className="grid gap-4 lg:grid-cols-[16rem_1fr]"
            aria-busy="true"
            aria-label="Loading roles"
          >
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-96 w-full" />
          </div>
        )}
      </>
    )
  }

  const { areas, implies } = areasQuery.data
  const view = get('view') === 'compare' ? 'compare' : 'roles'
  const role = roles.find((r) => r.name === get('role')) ?? roles[0]
  const staffRoles = roles.filter((r) => r.portal === 'admin')
  const ownRole = !isAdmin(me) && role.name === me?.role
  const readOnly = !canEdit || !role.permissionsEditable || ownRole
  const draft = drafts[role.name] ?? role.permissions
  const dirty = isDirty(role)
  const changes = dirty ? describeChanges(areas, role.permissions, draft) : []
  const canGive = (keys) => isAdmin(me) || keys.every((k) => me?.permissions?.includes(k))
  const select = (name) => update({ role: name, view: null }, { resetPage: false })

  const setDraft = (next) => setDrafts((d) => ({ ...d, [role.name]: next }))
  const discard = () =>
    setDrafts((d) => {
      const { [role.name]: _removed, ...rest } = d
      return rest
    })

  const onSave = async (event) => {
    event.preventDefault()
    try {
      await save.mutateAsync({ name: role.name, permissions: draft })
      discard()
      toast.success(
        `${role.label} updated${role.activeUserCount ? `: applies to ${people(role.activeUserCount)} straight away` : ''}`,
      )
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <>
      <PageHeader
        title="Roles & permissions"
        description="Choose what each staff role can see and change. Changes apply straight away to everyone with the role."
        actions={
          canEdit && (
            <Button onClick={() => setCreating({ copyFrom: null })}>
              <Plus aria-hidden="true" /> New role
            </Button>
          )
        }
      />

      <Tabs
        value={view}
        onValueChange={(v) =>
          update({ view: v === 'compare' ? 'compare' : null }, { resetPage: false })
        }
        className="mb-4"
      >
        <TabsList>
          <TabsTrigger value="roles">
            <Rows3 aria-hidden="true" /> Edit roles
          </TabsTrigger>
          <TabsTrigger value="compare">
            <LayoutGrid aria-hidden="true" /> Compare
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {view === 'compare' ? (
        <CompareRoles roles={staffRoles} areas={areas} onOpen={select} />
      ) : (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start">
          <div className="lg:sticky lg:top-4">
            <RoleList
              roles={roles}
              areas={areas}
              selected={role.name}
              onSelect={select}
              dirty={isDirty}
            />
          </div>

          <form onSubmit={onSave} className="grid min-w-0 gap-4" aria-labelledby="role-title">
            <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="grid min-w-0 gap-1.5">
                  <h2
                    id="role-title"
                    className="flex flex-wrap items-center gap-2 text-lg font-semibold"
                  >
                    <span className="wrap-anywhere">{role.label}</span>
                    <RoleBadges role={role} />
                  </h2>
                  {role.description && (
                    <p className="text-sm text-muted-foreground wrap-anywhere">
                      {role.description}
                    </p>
                  )}
                  <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                    <span>
                      {people(role.userCount)}
                      {role.userCount !== role.activeUserCount &&
                        ` (${role.activeUserCount} active)`}
                    </span>
                    {canSeeUsers && role.userCount > 0 && (
                      <Link
                        to={`/users?role=${encodeURIComponent(role.name)}`}
                        className="touch-target text-primary underline-offset-4 hover:underline"
                      >
                        See who
                      </Link>
                    )}
                  </p>
                </div>
                {canEdit && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setRenaming(true)}
                    >
                      <Pencil aria-hidden="true" /> Rename
                    </Button>
                    {role.portal === 'admin' && !role.fullAccess && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setCreating({ copyFrom: role })}
                      >
                        <Copy aria-hidden="true" /> Duplicate
                      </Button>
                    )}
                    {role.deletable && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleting(role)}
                      >
                        <Trash2 aria-hidden="true" /> Delete
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {role.fullAccess && (
                <Alert>
                  <Crown aria-hidden="true" />
                  <AlertDescription>
                    Admins can do everything, including things added in future updates. This can’t
                    be changed; give people a different role to limit what they can do.
                  </AlertDescription>
                </Alert>
              )}
              {role.portal === 'app' && (
                <Alert>
                  <GraduationCap aria-hidden="true" />
                  <AlertDescription>
                    Students sign in to the student app, where they only see their own courses,
                    results and certificates. They can’t open this admin panel, so there is nothing
                    to set here.
                  </AlertDescription>
                </Alert>
              )}
              {role.permissionsEditable && ownRole && (
                <Alert>
                  <Info aria-hidden="true" />
                  <AlertDescription>
                    This is your own role. Ask an admin to change it.
                  </AlertDescription>
                </Alert>
              )}
              {role.permissionsEditable && !canEdit && (
                <Alert>
                  <Info aria-hidden="true" />
                  <AlertDescription>You can see this role but not change it.</AlertDescription>
                </Alert>
              )}
              {role.permissionsEditable && canEdit && !ownRole && !isAdmin(me) && (
                <p className="text-sm text-muted-foreground">
                  You can only give access your own role has.
                </p>
              )}
            </section>

            {role.portal === 'admin' && !role.fullAccess && (
              <CourseScopeSetting
                role={role}
                readOnly={readOnly}
                canChooseAll={isAdmin(me) || !me?.limitedToAssignedCourses}
              />
            )}

            {role.portal === 'admin' && (
              <AccessEditor
                areas={areas}
                implies={implies}
                allPermissions={permissionsQuery.data}
                permissions={role.fullAccess ? role.permissions : draft}
                onChange={setDraft}
                readOnly={readOnly || save.isPending}
                canGive={canGive}
              />
            )}

            {!readOnly && dirty && (
              <div
                className={cn(
                  'sticky bottom-0 z-10 -mx-1 grid gap-2 rounded-t-xl border bg-card/95 p-3 shadow-lg backdrop-blur sm:flex sm:items-center sm:justify-between',
                  !dirty && 'shadow-none',
                )}
              >
                <p className="min-w-0 text-sm" aria-live="polite">
                  {dirty ? (
                    <>
                      <span className="font-medium">
                        {changes.length} change{changes.length === 1 ? '' : 's'}:
                      </span>{' '}
                      <span className="text-muted-foreground">
                        {changes
                          .slice(0, 3)
                          .map((c) =>
                            c.from === c.to
                              ? `${c.area.label} extras`
                              : `${c.area.label} ${levelLabel(c.area, c.from)} → ${levelLabel(c.area, c.to)}`,
                          )
                          .join('; ')}
                        {changes.length > 3 && ` and ${changes.length - 3} more`}
                      </span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">No unsaved changes.</span>
                  )}
                </p>
                <div className="flex shrink-0 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={discard}
                    disabled={!dirty || save.isPending}
                  >
                    Discard
                  </Button>
                  <SubmitButton pending={save.isPending} disabled={!dirty}>
                    Save changes
                  </SubmitButton>
                </div>
              </div>
            )}
          </form>
        </div>
      )}

      <RoleFormDialog
        open={Boolean(creating)}
        onOpenChange={(o) => !o && setCreating(null)}
        copyFrom={creating?.copyFrom}
        roles={staffRoles.filter((r) => !r.fullAccess)}
        onDone={(r) => select(r.name)}
      />
      <RoleFormDialog open={renaming} onOpenChange={setRenaming} role={role} roles={[]} />
      <DeleteRoleDialog
        role={deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        targets={staffRoles.filter(
          (r) => r.name !== deleting?.name && (isAdmin(me) || !r.fullAccess),
        )}
        onDone={() => select(null)}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => !open && blocker.state === 'blocked' && blocker.reset()}
        title="Leave without saving?"
        description={<p>Your permission changes have not been saved and will be lost.</p>}
        confirmLabel="Leave page"
        destructive
        closeOnConfirm={false}
        onConfirm={async () => blocker.proceed?.()}
      />
    </>
  )
}
