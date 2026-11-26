import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createEnrolment,
  extendEnrolment,
  getEnrolment,
  listEnrolments,
  restoreEnrolment,
  revokeEnrolment,
} from '@/api/endpoints/enrolments'
import { queryKeys } from '@/api/queryKeys'

/**
 * @param {import('@/api/endpoints/enrolments').EnrolmentListParams} params
 * @param {{ enabled?: boolean }} [options]
 */
export function useEnrolments(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.enrolments.list(params),
    queryFn: () => listEnrolments(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** @param {string | null | undefined} id */
export function useEnrolment(id) {
  return useQuery({
    queryKey: queryKeys.enrolments.detail(id),
    queryFn: () => getEnrolment(id),
    enabled: Boolean(id),
  })
}

/** Lists, the changed detail and the audit log can all change after an access change. */
function useInvalidateEnrolments() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.enrolments.all })
    queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
  }
}

export function useCreateEnrolment() {
  const invalidate = useInvalidateEnrolments()
  return useMutation({ mutationFn: createEnrolment, onSuccess: invalidate })
}

/**
 * Extend, revoke or restore one enrolment.
 * @param {string} id
 */
export function useEnrolmentActions(id) {
  const invalidate = useInvalidateEnrolments()
  const options = { onSuccess: invalidate }
  return {
    extend: useMutation({ mutationFn: (body) => extendEnrolment(id, body), ...options }),
    revoke: useMutation({ mutationFn: (body) => revokeEnrolment(id, body), ...options }),
    restore: useMutation({ mutationFn: (body) => restoreEnrolment(id, body), ...options }),
  }
}
