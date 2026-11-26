import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createLanguage,
  deleteLanguage,
  listAdminLanguages,
  makeDefaultLanguage,
  updateLanguage,
} from '@/api/endpoints/languages'
import { queryKeys } from '@/api/queryKeys'

/** All platform languages, inactive ones included. Needs `courses.read`. */
export function useAdminLanguages({ enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.adminLanguages,
    queryFn: listAdminLanguages,
    staleTime: 5 * 60_000,
    enabled,
  })
}

function useInvalidateLanguages() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.adminLanguages })
    // The public list (preferences) shows active languages only.
    queryClient.invalidateQueries({ queryKey: queryKeys.languages })
    queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
  }
}

export function useCreateLanguage() {
  const invalidate = useInvalidateLanguages()
  return useMutation({ mutationFn: createLanguage, onSuccess: invalidate })
}

export function useUpdateLanguage() {
  const invalidate = useInvalidateLanguages()
  return useMutation({
    mutationFn: ({ code, ...body }) => updateLanguage(code, body),
    onSuccess: invalidate,
  })
}

export function useMakeDefaultLanguage() {
  const invalidate = useInvalidateLanguages()
  return useMutation({ mutationFn: makeDefaultLanguage, onSuccess: invalidate })
}

export function useDeleteLanguage() {
  const invalidate = useInvalidateLanguages()
  return useMutation({ mutationFn: deleteLanguage, onSuccess: invalidate })
}
