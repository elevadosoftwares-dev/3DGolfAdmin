import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  anonymiseUser,
  getUser,
  getUserCourses,
  getUserSettings,
  inviteUser,
  listUsers,
  setUserCourses,
  updateUser,
  userAction,
} from '@/api/endpoints/users'
import { listAuditLogs } from '@/api/endpoints/audit'
import { queryKeys } from '@/api/queryKeys'

/** @param {import('@/api/endpoints/users').UserListParams} params */
export function useUsers(params) {
  return useQuery({
    queryKey: queryKeys.users.list(params),
    queryFn: () => listUsers(params),
    placeholderData: keepPreviousData,
  })
}

/** @param {string} id */
export function useUser(id) {
  return useQuery({ queryKey: queryKeys.users.detail(id), queryFn: () => getUser(id) })
}

/**
 * Audit history of one user.
 * @param {string} id
 * @param {number} page
 * @param {boolean} enabled
 */
export function useUserHistory(id, page, enabled) {
  const params = { entityType: 'user', entityId: id, page, pageSize: 10 }
  return useQuery({
    queryKey: queryKeys.audit.list(params),
    queryFn: () => listAuditLogs(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Refresh everything a user change can affect. */
function useInvalidateUser() {
  const queryClient = useQueryClient()
  return (user) => {
    if (user?.id) queryClient.setQueryData(queryKeys.users.detail(user.id), user)
    queryClient.invalidateQueries({ queryKey: queryKeys.users.all })
    queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
    // Editing yourself through /users changes /me too.
    queryClient.invalidateQueries({ queryKey: queryKeys.me })
  }
}

export function useInviteUser() {
  const invalidate = useInvalidateUser()
  return useMutation({ mutationFn: inviteUser, onSuccess: (user) => invalidate(user) })
}

/** @param {string} id */
export function useUpdateUser(id) {
  const invalidate = useInvalidateUser()
  return useMutation({
    mutationFn: (body) => updateUser(id, body),
    onSuccess: (user) => invalidate(user),
  })
}

/** @param {string} id */
export function useUserAction(id) {
  const invalidate = useInvalidateUser()
  return useMutation({
    /** @param {import('@/api/endpoints/users').UserAction} action */
    mutationFn: (action) => userAction(id, action),
    // activate/deactivate return the user; the others return { message }.
    onSuccess: (data) => invalidate(data && 'id' in data ? data : null),
  })
}

/**
 * The user's own settings, consents and signed-in devices.
 * @param {string} id
 */
export function useUserSettings(id) {
  return useQuery({ queryKey: queryKeys.users.settings(id), queryFn: () => getUserSettings(id) })
}

/**
 * Courses a staff member is assigned to.
 * @param {string} id
 * @param {boolean} [enabled]
 */
export function useUserCourses(id, enabled = true) {
  return useQuery({
    queryKey: queryKeys.users.courses(id),
    queryFn: () => getUserCourses(id),
    enabled,
  })
}

/** @param {string} id */
export function useSetUserCourses(id) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (courseIds) => setUserCourses(id, courseIds),
    onSuccess: (courses) => {
      queryClient.setQueryData(queryKeys.users.courses(id), courses)
      queryClient.invalidateQueries({ queryKey: ['courses', 'staff'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
    },
  })
}

/** Closing an account also changes its help requests and every list that shows the student. */
export function useAnonymiseUser() {
  const invalidate = useInvalidateUser()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }) => anonymiseUser(id, body),
    onSuccess: (user) => {
      invalidate(user)
      for (const key of [['support'], ['enrolments'], ['certificates'], ['payments'], ['orders']]) {
        queryClient.invalidateQueries({ queryKey: key })
      }
    },
  })
}
