import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createMediaFolder,
  deleteMedia,
  deleteMediaFolder,
  getMedia,
  getMediaFolders,
  listMedia,
  renameMediaFolder,
  updateMedia,
  uploadMedia,
} from '@/api/endpoints/media'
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

/** Languages, Shared and folders, with file counts. */
export function useMediaFolders({ enabled = true } = {}) {
  return useQuery({ queryKey: queryKeys.media.folders, queryFn: getMediaFolders, enabled })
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

/** Rename (`title`) and/or move (`folderId`, `languageCode`) a file. */
export function useUpdateMedia() {
  const invalidate = useInvalidateMedia()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }) => updateMedia(id, body),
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

export function useCreateMediaFolder() {
  const invalidate = useInvalidateMedia()
  return useMutation({ mutationFn: createMediaFolder, onSuccess: invalidate })
}

export function useRenameMediaFolder() {
  const invalidate = useInvalidateMedia()
  return useMutation({
    mutationFn: ({ id, name }) => renameMediaFolder(id, { name }),
    onSuccess: invalidate,
  })
}

export function useDeleteMediaFolder() {
  const invalidate = useInvalidateMedia()
  return useMutation({ mutationFn: deleteMediaFolder, onSuccess: invalidate })
}
