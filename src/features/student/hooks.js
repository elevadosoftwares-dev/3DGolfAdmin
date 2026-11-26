import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { studentGet, studentRequest } from './session'

/** All student queries share this prefix so logging out can drop them in one go. */
export const STUDENT_KEY = ['student']

/** The logged-in student's profile (`GET /api/app/me`). */
export const useStudentMe = () =>
  useQuery({
    queryKey: [...STUDENT_KEY, 'me'],
    queryFn: () => studentGet('/api/app/me'),
    retry: false,
  })

/** Enrolled courses, active and expired (`GET /api/app/courses`). */
export const useStudentCourses = () =>
  useQuery({
    queryKey: [...STUDENT_KEY, 'courses'],
    queryFn: () => studentGet('/api/app/courses'),
    retry: false,
  })

/** A course's assessments with eligibility (`GET /api/app/courses/:id/assessments`). */
export const useCourseAssessments = (courseId) =>
  useQuery({
    queryKey: [...STUDENT_KEY, 'assessments', courseId],
    queryFn: () => studentGet(`/api/app/courses/${courseId}/assessments`),
    retry: false,
  })

/** A course as the student is served it, with lesson progress and the resume point. */
export const useStudentCourse = (courseId) =>
  useQuery({
    queryKey: [...STUDENT_KEY, 'course', courseId],
    queryFn: () => studentGet(`/api/app/courses/${courseId}`),
    retry: false,
  })

/** Certificate requirements and the certificate of one course (`GET /api/app/courses/:id/certificate`). */
export const useCourseCertificate = (courseId) =>
  useQuery({
    queryKey: [...STUDENT_KEY, 'certificate', courseId],
    queryFn: () => studentGet(`/api/app/courses/${courseId}/certificate`),
    retry: false,
  })

/** Every certificate of the student (`GET /api/app/certificates`). */
export const useMyCertificates = () =>
  useQuery({
    queryKey: [...STUDENT_KEY, 'certificates'],
    queryFn: () => studentGet('/api/app/certificates'),
    retry: false,
  })

/** One lesson; opening it also makes it the course's resume point. */
export const useStudentLesson = (courseId, lessonId) =>
  useQuery({
    queryKey: [...STUDENT_KEY, 'lesson', courseId, lessonId],
    queryFn: () => studentGet(`/api/app/courses/${courseId}/lessons/${lessonId}`),
    retry: false,
    // Media links are signed and expire; don't reuse an old copy.
    staleTime: 0,
    gcTime: 60_000,
  })

/** An assessment with eligibility, rules and the student's past attempts. */
export const useStudentAssessment = (courseId, assessmentId) =>
  useQuery({
    queryKey: [...STUDENT_KEY, 'assessment', courseId, assessmentId],
    queryFn: () => studentGet(`/api/app/courses/${courseId}/assessments/${assessmentId}`),
    retry: false,
  })

/** An attempt: questions and saved answers while open, the result afterwards. */
export const useStudentAttempt = (attemptId) =>
  useQuery({
    queryKey: [...STUDENT_KEY, 'attempt', attemptId],
    queryFn: () => studentGet(`/api/app/attempts/${attemptId}`),
    retry: false,
    refetchOnWindowFocus: false,
    // The answer form starts from this data once, so coming back must read the saved
    // answers afresh rather than show a cached copy from before they were made.
    gcTime: 0,
  })

/** Progress, eligibility and course lists all change after studying or an attempt. */
export function useRefreshStudent() {
  const queryClient = useQueryClient()
  return () =>
    queryClient.invalidateQueries({
      queryKey: STUDENT_KEY,
      predicate: (q) => q.queryKey[1] !== 'me' && q.queryKey[1] !== 'lesson',
    })
}

/**
 * Save lesson progress: `{ lessonId, positionSeconds, durationSeconds }` for video,
 * `{ lessonId, completed: true }` otherwise. The lesson id travels with each save, so a save
 * sent while leaving one lesson for the next still goes to the right lesson.
 * @param {string} courseId
 */
export function useSaveLessonProgress(courseId) {
  const refresh = useRefreshStudent()
  return useMutation({
    mutationFn: ({ lessonId, ...body }) =>
      studentRequest('put', `/api/app/courses/${courseId}/lessons/${lessonId}/progress`, body),
    onSuccess: refresh,
  })
}

/** Start an attempt (or get the open one back). */
export function useStartAttempt(courseId, assessmentId) {
  const refresh = useRefreshStudent()
  return useMutation({
    mutationFn: () =>
      studentRequest(
        'post',
        `/api/app/courses/${courseId}/assessments/${assessmentId}/attempts`,
        {},
      ),
    onSuccess: refresh,
  })
}

/** Announcements staff posted on a course (`GET /api/app/courses/:id/announcements`). */
export const useCourseAnnouncements = (courseId) =>
  useQuery({
    queryKey: [...STUDENT_KEY, 'announcements', courseId],
    queryFn: () => studentGet(`/api/app/courses/${courseId}/announcements?pageSize=20`),
    retry: false,
  })

/** Ask staff to renew a certificate (the link in certificate expiry emails leads here). */
export function useRequestRenewal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, note }) =>
      studentRequest('post', `/api/app/certificates/${id}/renewal-request`, { note: note || null }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: STUDENT_KEY }),
  })
}
