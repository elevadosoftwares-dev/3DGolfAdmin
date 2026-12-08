import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getSupportSettings,
  getSupportSummary,
  getTicket,
  listSupportStaff,
  listTickets,
  replyToTicket,
  saveSupportSettings,
  updateTicket,
} from '@/api/endpoints/support'
import { queryKeys } from '@/api/queryKeys'
import { usePermission } from '@/auth/usePermission'
import { Permissions } from '@/lib/permissions'

/** @param {import('@/api/endpoints/support').TicketListParams} params */
export function useTickets(params) {
  return useQuery({
    queryKey: queryKeys.support.list(params),
    queryFn: () => listTickets(params),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })
}

/** Counts for the menu badge and inbox tabs; only fetched for staff who handle support. */
export function useSupportSummary() {
  const allowed = usePermission(Permissions.SUPPORT_MANAGE)
  return useQuery({
    queryKey: queryKeys.support.summary,
    queryFn: getSupportSummary,
    enabled: allowed,
    refetchInterval: 60_000,
    staleTime: 30_000,
  })
}

/** @param {string} id */
export function useTicket(id) {
  return useQuery({ queryKey: queryKeys.support.detail(id), queryFn: () => getTicket(id) })
}

export function useSupportStaff() {
  return useQuery({
    queryKey: queryKeys.support.staff,
    queryFn: listSupportStaff,
    staleTime: 300_000,
  })
}

/** Keeps the request's page, the inbox lists and counts in step after a change. */
function useTicketChanged() {
  const queryClient = useQueryClient()
  return (ticket) => {
    queryClient.setQueryData(queryKeys.support.detail(ticket.id), ticket)
    queryClient.invalidateQueries({ queryKey: ['support', 'list'] })
    queryClient.invalidateQueries({ queryKey: queryKeys.support.summary })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all })
  }
}

export function useReplyToTicket() {
  const onSuccess = useTicketChanged()
  return useMutation({ mutationFn: ({ id, ...body }) => replyToTicket(id, body), onSuccess })
}

export function useUpdateTicket() {
  const onSuccess = useTicketChanged()
  return useMutation({ mutationFn: ({ id, ...body }) => updateTicket(id, body), onSuccess })
}

export function useSupportSettings() {
  return useQuery({ queryKey: queryKeys.support.settings, queryFn: getSupportSettings })
}

export function useSaveSupportSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveSupportSettings,
    onSuccess: (settings) => {
      queryClient.setQueryData(queryKeys.support.settings, settings)
      queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
    },
  })
}
