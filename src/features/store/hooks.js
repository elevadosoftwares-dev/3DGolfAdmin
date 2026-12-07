import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createCoupon,
  deleteCoupon,
  getOrder,
  listCoupons,
  listOrders,
  refundOrder,
  updateCoupon,
} from '@/api/endpoints/store'
import { queryKeys } from '@/api/queryKeys'

/** @param {import('@/api/endpoints/store').OrderListParams} params */
export function useOrders(params) {
  return useQuery({
    queryKey: queryKeys.orders.list(params),
    queryFn: () => listOrders(params),
    placeholderData: keepPreviousData,
  })
}

/** @param {string} id */
export function useOrder(id) {
  return useQuery({ queryKey: queryKeys.orders.detail(id), queryFn: () => getOrder(id) })
}

/** A refund changes the order, its payments (voided when full), the dashboard and the audit log. */
export function useRefundOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }) => refundOrder(id, body),
    onSuccess: (order) => {
      queryClient.setQueryData(queryKeys.orders.detail(order.id), order)
      for (const key of [
        queryKeys.orders.all,
        queryKeys.payments.all,
        queryKeys.enrolments.all,
        queryKeys.audit.all,
        ['dashboard'],
      ]) {
        queryClient.invalidateQueries({ queryKey: key })
      }
    },
  })
}

export function useCoupons() {
  return useQuery({ queryKey: queryKeys.coupons.list, queryFn: listCoupons })
}

function useInvalidateCoupons() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.coupons.all })
    queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
  }
}

export function useSaveCoupon() {
  const onSuccess = useInvalidateCoupons()
  return useMutation({
    mutationFn: ({ id, body }) => (id ? updateCoupon(id, body) : createCoupon(body)),
    onSuccess,
  })
}

export function useDeleteCoupon() {
  const onSuccess = useInvalidateCoupons()
  return useMutation({ mutationFn: deleteCoupon, onSuccess })
}
