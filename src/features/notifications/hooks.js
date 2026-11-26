import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/api/endpoints/notifications'
import { queryKeys } from '@/api/queryKeys'

/** Waiting emails change on their own (the worker sends them), so the log refreshes itself. */
const LIVE = 15_000

/** @param {import('@/api/endpoints/notifications').NotificationListParams} params */
export function useNotifications(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.notifications.list(params),
    queryFn: () => api.listNotifications(params),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE,
    enabled,
  })
}

export function useNotificationSummary() {
  return useQuery({
    queryKey: queryKeys.notifications.summary,
    queryFn: api.notificationSummary,
    refetchInterval: LIVE,
  })
}

/** @param {string | null | undefined} id */
export function useNotification(id) {
  return useQuery({
    queryKey: queryKeys.notifications.detail(id ?? ''),
    queryFn: () => api.getNotification(/** @type {string} */ (id)),
    enabled: Boolean(id),
    // Keep polling while it is still on its way.
    refetchInterval: (query) =>
      ['queued', 'sending'].includes(query.state.data?.status ?? '') ? 3_000 : false,
  })
}

export function useNotificationSettings() {
  return useQuery({
    queryKey: queryKeys.notifications.settings,
    queryFn: api.getNotificationSettings,
  })
}

export function useEmailTemplates() {
  return useQuery({ queryKey: queryKeys.emailTemplates.list, queryFn: api.listEmailTemplates })
}

/** @param {string | undefined} key */
export function useEmailTemplate(key) {
  return useQuery({
    queryKey: queryKeys.emailTemplates.detail(key ?? ''),
    queryFn: () => api.getEmailTemplate(/** @type {string} */ (key)),
    enabled: Boolean(key),
    retry: false,
  })
}

function useInvalidate(keys) {
  const queryClient = useQueryClient()
  return () => {
    for (const key of [...keys, queryKeys.audit.all])
      queryClient.invalidateQueries({ queryKey: key })
  }
}

const useInvalidateLog = () => useInvalidate([queryKeys.notifications.all])
const useInvalidateTemplates = () =>
  useInvalidate([queryKeys.emailTemplates.all, queryKeys.notifications.all])

export function useRetryNotification() {
  const onSuccess = useInvalidateLog()
  return useMutation({ mutationFn: api.retryNotification, onSuccess })
}

export function useCancelNotification() {
  const onSuccess = useInvalidateLog()
  return useMutation({ mutationFn: api.cancelNotification, onSuccess })
}

export function useRetryFailed() {
  const onSuccess = useInvalidateLog()
  return useMutation({ mutationFn: api.retryFailedNotifications, onSuccess })
}

export function useRunNotifications() {
  const onSuccess = useInvalidateLog()
  return useMutation({ mutationFn: api.runNotifications, onSuccess })
}

export function useSaveNotificationSettings() {
  const onSuccess = useInvalidateLog()
  return useMutation({ mutationFn: api.saveNotificationSettings, onSuccess })
}

/** @param {string} key */
export function useSaveTemplateText(key) {
  const onSuccess = useInvalidateTemplates()
  return useMutation({
    mutationFn: ({ lang, subject, body }) =>
      api.saveEmailTemplateText(key, lang, { subject, body }),
    onSuccess,
  })
}

/** @param {string} key */
export function useResetTemplateText(key) {
  const onSuccess = useInvalidateTemplates()
  return useMutation({ mutationFn: (lang) => api.resetEmailTemplateText(key, lang), onSuccess })
}

/** @param {string} key */
export function useSetTemplateEnabled(key) {
  const onSuccess = useInvalidateTemplates()
  return useMutation({
    mutationFn: (enabled) => api.setEmailTemplateEnabled(key, enabled),
    onSuccess,
  })
}

/** @param {string} key */
export function useSendTestEmail(key) {
  const onSuccess = useInvalidateLog()
  return useMutation({ mutationFn: (body) => api.sendTestEmail(key, body), onSuccess })
}

// ---- Announcements -----------------------------------------------------------

/** @param {string} courseId @param {{ page?: number, pageSize?: number }} params */
export function useAnnouncements(courseId, params) {
  return useQuery({
    queryKey: queryKeys.announcements.list(courseId, params),
    queryFn: () => api.listAnnouncements(courseId, params),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE,
  })
}

/** @param {string} courseId */
export function useCreateAnnouncement(courseId) {
  const onSuccess = useInvalidate([queryKeys.announcements.all, queryKeys.notifications.all])
  return useMutation({ mutationFn: (body) => api.createAnnouncement(courseId, body), onSuccess })
}

/** @param {string} courseId */
export function useDeleteAnnouncement(courseId) {
  const onSuccess = useInvalidate([queryKeys.announcements.all, queryKeys.notifications.all])
  return useMutation({ mutationFn: (id) => api.deleteAnnouncement(courseId, id), onSuccess })
}

export function useDismissRenewal() {
  const onSuccess = useInvalidate([queryKeys.certificates.all])
  return useMutation({
    mutationFn: ({ id, note }) => api.dismissRenewalRequest(id, { note: note || null }),
    onSuccess,
  })
}
