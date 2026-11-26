import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  changeEmail,
  changePassword,
  listSessions,
  removeAvatar,
  revokeOtherSessions,
  revokeSession,
  updateMe,
  updatePreferences,
  uploadAvatar,
} from '@/api/endpoints/me'
import { listLanguages } from '@/api/endpoints/public'
import { queryKeys } from '@/api/queryKeys'

export function useUpdateProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updateMe,
    // PATCH /me returns the full account, permissions and preferences included.
    onSuccess: (me) => {
      queryClient.setQueryData(queryKeys.me, me)
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all })
    },
  })
}

export function useUpdatePreferences() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: updatePreferences,
    // Updating the cached /me changes the time zone of every date on screen immediately.
    onSuccess: (preferences) =>
      queryClient.setQueryData(queryKeys.me, (me) => (me ? { ...me, preferences } : me)),
  })
}

export function useChangePassword() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: changePassword,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.sessions }),
  })
}

export function useChangeEmail() {
  return useMutation({ mutationFn: changeEmail })
}

export function useLanguages() {
  return useQuery({ queryKey: queryKeys.languages, queryFn: listLanguages, staleTime: 60 * 60_000 })
}

export function useSessions() {
  return useQuery({ queryKey: queryKeys.sessions, queryFn: listSessions })
}

export function useRevokeSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: revokeSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.sessions }),
  })
}

export function useRevokeOtherSessions() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: revokeOtherSessions,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.sessions }),
  })
}

/** Upload or remove the profile photo. Both return the full account. */
export function useAvatar() {
  const queryClient = useQueryClient()
  const onSuccess = (me) => {
    queryClient.setQueryData(queryKeys.me, me)
    queryClient.invalidateQueries({ queryKey: queryKeys.users.all })
  }
  return {
    upload: useMutation({ mutationFn: uploadAvatar, onSuccess }),
    remove: useMutation({ mutationFn: removeAvatar, onSuccess }),
  }
}
