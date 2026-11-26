import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { listPayments, recordPayment, voidPayment } from '@/api/endpoints/payments'
import { queryKeys } from '@/api/queryKeys'

/**
 * @param {import('@/api/endpoints/payments').PaymentListParams} params
 * @param {{ enabled?: boolean }} [options]
 */
export function usePayments(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.payments.list(params),
    queryFn: () => listPayments(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** A payment changes payment lists, enrolment payment status, retake eligibility and the audit log. */
function useInvalidatePayments() {
  const queryClient = useQueryClient()
  return () => {
    for (const key of [
      queryKeys.payments.all,
      queryKeys.enrolments.all,
      queryKeys.assessments.all,
      queryKeys.audit.all,
    ]) {
      queryClient.invalidateQueries({ queryKey: key })
    }
  }
}

export function useRecordPayment() {
  const onSuccess = useInvalidatePayments()
  return useMutation({ mutationFn: recordPayment, onSuccess })
}

export function useVoidPayment() {
  const onSuccess = useInvalidatePayments()
  return useMutation({
    mutationFn: ({ id, reason }) => voidPayment(id, { reason }),
    onSuccess,
  })
}
