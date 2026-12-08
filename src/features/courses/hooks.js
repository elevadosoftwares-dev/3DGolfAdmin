import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/api/endpoints/courses'
import { queryKeys } from '@/api/queryKeys'

/** @param {import('@/api/endpoints/courses').CourseListParams} params */
export function useCourses(params) {
  return useQuery({
    queryKey: queryKeys.courses.list(params),
    queryFn: () => api.listCourses(params),
    placeholderData: keepPreviousData,
  })
}

/** @param {string} id */
export function useCourse(id) {
  return useQuery({
    queryKey: queryKeys.courses.detail(id),
    queryFn: () => api.getCourse(id),
    enabled: Boolean(id),
  })
}

/** @param {string} id @param {string | null} language */
export function useCoursePreview(id, language) {
  return useQuery({
    queryKey: queryKeys.courses.preview(id, language),
    queryFn: () => api.previewCourse(id, language),
    enabled: Boolean(language),
  })
}

/** @param {string} id */
export function useCourseVersions(id) {
  return useQuery({
    queryKey: queryKeys.courses.versions(id),
    queryFn: () => api.listVersions(id),
  })
}

/** @param {string} id @param {string | null} versionId */
export function useCourseVersion(id, versionId) {
  return useQuery({
    queryKey: queryKeys.courses.version(id, versionId),
    queryFn: () => api.getVersion(id, versionId),
    enabled: Boolean(versionId),
  })
}

/** @param {string} id @param {string | null} language */
export function useLiveCourse(id, language) {
  return useQuery({
    queryKey: queryKeys.courses.live(id, language),
    queryFn: () => api.getLiveCourse(id, language),
    enabled: Boolean(language),
    retry: false,
  })
}

/**
 * Store a fresh course draft returned by a change, and mark everything derived from it stale.
 * @returns {(course: import('@/api/types').CourseDetail) => void}
 */
export function useApplyCourse() {
  const queryClient = useQueryClient()
  return (course) => {
    queryClient.setQueryData(queryKeys.courses.detail(course.id), course)
    // Lists, previews, versions and live views (but not the detail we just set).
    queryClient.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === 'courses' &&
        !(query.queryKey[1] === 'detail' && query.queryKey[2] === course.id),
    })
    queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
    // Usage of files changes when lessons point at them.
    queryClient.invalidateQueries({ queryKey: queryKeys.media.all })
  }
}

export function useCreateCourse() {
  const apply = useApplyCourse()
  return useMutation({ mutationFn: api.createCourse, onSuccess: apply })
}

export function useDuplicateCourse(id) {
  const apply = useApplyCourse()
  return useMutation({ mutationFn: (body) => api.duplicateCourse(id, body), onSuccess: apply })
}

export function useDeleteCourse(id) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.deleteCourse(id),
    onSuccess: () => {
      // The deleted detail is left to expire: refetching it now would only 404.
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.list({}).slice(0, 2) })
      queryClient.invalidateQueries({ queryKey: queryKeys.media.all })
    },
  })
}

/**
 * A change to course `id` whose response is the course draft (or `{ id, course }`).
 * @template V
 * @param {string} id
 * @param {(variables: V) => Promise<any>} fn
 */
export function useCourseMutation(id, fn) {
  const apply = useApplyCourse()
  return useMutation({
    mutationFn: fn,
    onSuccess: (result) => {
      if (result?.course) apply(result.course)
      else if (result?.id === id) apply(result)
    },
  })
}

/** Publishing also replaces the version list. */
export function usePublishCourse(id) {
  return useCourseMutation(id, (body) => api.publishCourse(id, body))
}

/**
 * Instructors and other staff assigned to the course.
 * @param {string} id
 */
export function useCourseStaff(id) {
  return useQuery({ queryKey: queryKeys.courses.staff(id), queryFn: () => api.getCourseStaff(id) })
}

/** @param {string} id */
export function useSetCourseStaff(id) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userIds) => api.setCourseStaff(id, userIds),
    onSuccess: (staff) => {
      queryClient.setQueryData(queryKeys.courses.staff(id), staff)
      queryClient.invalidateQueries({ queryKey: ['users', 'courses'] })
      queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
    },
  })
}
