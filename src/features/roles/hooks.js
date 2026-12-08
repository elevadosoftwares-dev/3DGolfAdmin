import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createRole,
  deleteRole,
  getRoleAreas,
  listPermissions,
  listRoles,
  setRolePermissions,
  updateRole,
} from '@/api/endpoints/roles'
import { queryKeys } from '@/api/queryKeys'

export function useRoles(options = {}) {
  return useQuery({ queryKey: queryKeys.roles, queryFn: listRoles, ...options })
}

export function usePermissionList() {
  return useQuery({
    queryKey: queryKeys.permissions,
    queryFn: listPermissions,
    staleTime: 10 * 60_000,
  })
}

/** Areas with access levels; they only change with a new API release. */
export function useRoleAreas() {
  return useQuery({ queryKey: queryKeys.roleAreas, queryFn: getRoleAreas, staleTime: 60 * 60_000 })
}

/** After any role change: roles, audit log, users (role names) and my own permissions. */
function useRefresh() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.roles, exact: true })
    queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
    queryClient.invalidateQueries({ queryKey: queryKeys.users.all })
    queryClient.invalidateQueries({ queryKey: queryKeys.me })
  }
}

/** Puts a changed role into the cached list straight away. */
function useUpsert() {
  const queryClient = useQueryClient()
  return (role) =>
    queryClient.setQueryData(queryKeys.roles, (roles) =>
      roles?.some((r) => r.name === role.name)
        ? roles.map((r) => (r.name === role.name ? role : r))
        : [...(roles ?? []), role],
    )
}

export function useSetRolePermissions() {
  const refresh = useRefresh()
  const upsert = useUpsert()
  return useMutation({
    /** @param {{ name: string, permissions: string[] }} vars */
    mutationFn: ({ name, permissions }) => setRolePermissions(name, permissions),
    onSuccess: (role) => {
      upsert(role)
      refresh()
    },
  })
}

export function useCreateRole() {
  const refresh = useRefresh()
  const upsert = useUpsert()
  return useMutation({
    mutationFn: createRole,
    onSuccess: (role) => {
      upsert(role)
      refresh()
    },
  })
}

export function useUpdateRole() {
  const refresh = useRefresh()
  const upsert = useUpsert()
  return useMutation({
    /** @param {{ name: string, label?: string, description?: string | null, courseScope?: 'all' | 'assigned' }} vars */
    mutationFn: ({ name, ...body }) => updateRole(name, body),
    onSuccess: (role) => {
      upsert(role)
      refresh()
    },
  })
}

export function useDeleteRole() {
  const refresh = useRefresh()
  const queryClient = useQueryClient()
  return useMutation({
    /** @param {{ name: string, moveTo?: string }} vars */
    mutationFn: ({ name, moveTo }) => deleteRole(name, moveTo),
    onSuccess: (_r, { name }) => {
      queryClient.setQueryData(queryKeys.roles, (roles) => roles?.filter((r) => r.name !== name))
      refresh()
    },
  })
}

/**
 * Whether two permission lists contain the same keys.
 * @param {string[]} a
 * @param {string[]} b
 */
export function samePermissions(a, b) {
  if (a.length !== b.length) return false
  const set = new Set(a)
  return b.every((key) => set.has(key))
}
