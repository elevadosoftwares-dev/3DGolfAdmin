import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { deleteMedia, getMedia, listMedia, renameMedia, uploadMedia } from '@/api/endpoints/media'
import { queryKeys } from '@/api/queryKeys'

/** @param {import('@/api/endpoints/media').MediaListParams} params */
export function useMediaList(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.media.list(params),
    queryFn: () => listMedia(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** @param {string | null} id */
export function useMediaAsset(id) {
  return useQuery({
    queryKey: queryKeys.media.detail(id),
    queryFn: () => getMedia(id),
    enabled: Boolean(id),
  })
}

function useInvalidateMedia() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.media.all })
    queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
  }
}

export function useUploadMedia() {
  const invalidate = useInvalidateMedia()
  return useMutation({ mutationFn: uploadMedia, onSuccess: invalidate })
}

export function useRenameMedia() {
  const invalidate = useInvalidateMedia()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, title }) => renameMedia(id, { title }),
    onSuccess: () => {
      invalidate()
      // Course drafts show file titles.
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.all })
    },
  })
}

export function useDeleteMedia() {
  const invalidate = useInvalidateMedia()
  return useMutation({ mutationFn: deleteMedia, onSuccess: invalidate })
}
