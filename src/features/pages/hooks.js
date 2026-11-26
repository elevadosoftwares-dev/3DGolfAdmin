import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createPage,
  deletePage,
  deletePageTranslation,
  getPage,
  listPages,
  pageTranslationAction,
  savePageDraft,
} from '@/api/endpoints/cms'
import { queryKeys } from '@/api/queryKeys'

export function usePages() {
  return useQuery({ queryKey: queryKeys.pages.list, queryFn: listPages })
}

/** @param {string} slug */
export function usePage(slug) {
  return useQuery({ queryKey: queryKeys.pages.detail(slug), queryFn: () => getPage(slug) })
}

/** Store a returned page and refresh the list. */
function useApplyPage() {
  const queryClient = useQueryClient()
  return (page) => {
    if (page?.slug) queryClient.setQueryData(queryKeys.pages.detail(page.slug), page)
    queryClient.invalidateQueries({ queryKey: queryKeys.pages.list })
    queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
  }
}

export function useCreatePage() {
  const apply = useApplyPage()
  return useMutation({ mutationFn: createPage, onSuccess: apply })
}

/** @param {string} slug */
export function useDeletePage(slug) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => deletePage(slug),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.pages.list })
    },
  })
}

/** @param {string} slug */
export function useSavePageDraft(slug) {
  const apply = useApplyPage()
  return useMutation({
    mutationFn: ({ lang, ...body }) => savePageDraft(slug, lang, body),
    onSuccess: apply,
  })
}

/** @param {string} slug */
export function usePageTranslationAction(slug) {
  const apply = useApplyPage()
  return useMutation({
    /** @param {{ lang: string, action: 'publish' | 'unpublish' | 'delete' }} input */
    mutationFn: ({ lang, action }) =>
      action === 'delete'
        ? deletePageTranslation(slug, lang)
        : pageTranslationAction(slug, lang, action),
    onSuccess: apply,
  })
}
