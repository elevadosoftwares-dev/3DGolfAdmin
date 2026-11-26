import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createFaq,
  deleteFaq,
  deleteFaqTranslation,
  listFaqs,
  reorderFaqs,
  saveFaqTranslation,
  updateFaq,
} from '@/api/endpoints/cms'
import { queryKeys } from '@/api/queryKeys'

export function useFaqs() {
  return useQuery({ queryKey: queryKeys.faqs, queryFn: listFaqs })
}

function useInvalidateFaqs() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.faqs })
    queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
  }
}

export function useCreateFaq() {
  const invalidate = useInvalidateFaqs()
  return useMutation({ mutationFn: createFaq, onSuccess: invalidate })
}

export function useUpdateFaq() {
  const invalidate = useInvalidateFaqs()
  return useMutation({
    mutationFn: ({ id, ...body }) => updateFaq(id, body),
    onSuccess: invalidate,
  })
}

export function useDeleteFaq() {
  const invalidate = useInvalidateFaqs()
  return useMutation({ mutationFn: deleteFaq, onSuccess: invalidate })
}

export function useSaveFaqTranslation() {
  const invalidate = useInvalidateFaqs()
  return useMutation({
    mutationFn: ({ id, lang, ...body }) => saveFaqTranslation(id, lang, body),
    onSuccess: invalidate,
  })
}

export function useDeleteFaqTranslation() {
  const invalidate = useInvalidateFaqs()
  return useMutation({
    mutationFn: ({ id, lang }) => deleteFaqTranslation(id, lang),
    onSuccess: invalidate,
  })
}

/** Optimistic: the list reorders at once and rolls back if the API refuses. */
export function useReorderFaqs() {
  const queryClient = useQueryClient()
  const invalidate = useInvalidateFaqs()
  return useMutation({
    /** @param {import('@/api/types').Faq[]} ordered */
    mutationFn: (ordered) => reorderFaqs(ordered.map((f) => f.id)),
    onMutate: async (ordered) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.faqs })
      const previous = queryClient.getQueryData(queryKeys.faqs)
      queryClient.setQueryData(queryKeys.faqs, ordered)
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.faqs, context.previous)
    },
    onSettled: invalidate,
  })
}
