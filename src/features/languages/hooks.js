import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createLanguage,
  deleteLanguage,
  getLanguageTranslationStatus,
  getTranslationStatus,
  listAdminLanguages,
  makeDefaultLanguage,
  updateLanguage,
} from '@/api/endpoints/languages'
import { listAppTexts, saveAppTexts } from '@/api/endpoints/appTexts'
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

/** Translation progress of every language. Needs `courses.read`. */
export function useTranslationStatus({ enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.translationStatus.all,
    queryFn: getTranslationStatus,
    staleTime: 60_000,
    enabled,
  })
}

/** One language's progress with what is missing. */
export function useLanguageTranslationStatus(code) {
  return useQuery({
    queryKey: queryKeys.translationStatus.detail(code),
    queryFn: () => getLanguageTranslationStatus(code),
    staleTime: 30_000,
  })
}

/** Every app text with its translation in `language`. */
export function useAppTexts(language) {
  return useQuery({
    queryKey: queryKeys.appTexts(language),
    queryFn: () => listAppTexts(language),
    enabled: Boolean(language),
  })
}

export function useSaveAppTexts() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ language, texts }) => saveAppTexts(language, texts),
    onSuccess: (_, { language }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.appTexts(language) })
      queryClient.invalidateQueries({ queryKey: queryKeys.translationStatus.all })
      queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
    },
  })
}

function useInvalidateLanguages() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.adminLanguages })
    queryClient.invalidateQueries({ queryKey: queryKeys.translationStatus.all })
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
