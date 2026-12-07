import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/api/endpoints/assessments'
import { queryKeys } from '@/api/queryKeys'
import { useCourses } from '@/features/courses/hooks'

// ---- Question banks ---------------------------------------------------------

/** @param {object} params @param {{ enabled?: boolean }} [options] */
export function useBanks(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.banks.list(params),
    queryFn: () => api.listBanks(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** @param {string | null | undefined} id */
export function useBank(id) {
  return useQuery({
    queryKey: queryKeys.banks.detail(id),
    queryFn: () => api.getBank(id),
    enabled: Boolean(id),
  })
}

/** Banks, their questions (also shown inside assessments) and the audit log. */
function useInvalidateBanks() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.banks.all })
    queryClient.invalidateQueries({ queryKey: queryKeys.assessments.all })
    queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
  }
}

export function useCreateBank() {
  const invalidate = useInvalidateBanks()
  return useMutation({ mutationFn: api.createBank, onSuccess: invalidate })
}

/** Every change to one bank and its questions. @param {string} bankId */
export function useBankMutations(bankId) {
  const invalidate = useInvalidateBanks()
  const options = { onSuccess: invalidate }
  return {
    update: useMutation({ mutationFn: (body) => api.updateBank(bankId, body), ...options }),
    remove: useMutation({ mutationFn: () => api.deleteBank(bankId), ...options }),
    createQuestion: useMutation({
      mutationFn: (body) => api.createQuestion(bankId, body),
      ...options,
    }),
    updateQuestion: useMutation({
      mutationFn: ({ questionId, body }) => api.updateQuestion(bankId, questionId, body),
      ...options,
    }),
    deleteQuestion: useMutation({
      mutationFn: (questionId) => api.deleteQuestion(bankId, questionId),
      ...options,
    }),
    translateQuestion: useMutation({
      mutationFn: ({ questionId, lang, body }) =>
        api.translateQuestion(bankId, questionId, lang, body),
      ...options,
    }),
    reorder: useMutation({
      mutationFn: (questionIds) => api.reorderQuestions(bankId, questionIds),
      ...options,
    }),
  }
}

// ---- Assessments ------------------------------------------------------------

/** @param {object} params @param {{ enabled?: boolean }} [options] */
export function useAssessments(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.assessments.list(params),
    queryFn: () => api.listAssessments(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** @param {string | null | undefined} id */
export function useAssessment(id) {
  return useQuery({
    queryKey: queryKeys.assessments.detail(id),
    queryFn: () => api.getAssessment(id),
    enabled: Boolean(id),
  })
}

function useInvalidateAssessments() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.assessments.all })
    queryClient.invalidateQueries({ queryKey: queryKeys.banks.all })
    queryClient.invalidateQueries({ queryKey: queryKeys.attempts.all })
    queryClient.invalidateQueries({ queryKey: queryKeys.audit.all })
  }
}

export function useCreateAssessment() {
  const invalidate = useInvalidateAssessments()
  return useMutation({ mutationFn: api.createAssessment, onSuccess: invalidate })
}

/** @param {string} id */
export function useAssessmentMutations(id) {
  const invalidate = useInvalidateAssessments()
  const options = { onSuccess: invalidate }
  return {
    update: useMutation({ mutationFn: (body) => api.updateAssessment(id, body), ...options }),
    setQuestions: useMutation({
      mutationFn: (questionIds) => api.setAssessmentQuestions(id, questionIds),
      ...options,
    }),
    action: useMutation({ mutationFn: (action) => api.assessmentAction(id, action), ...options }),
    remove: useMutation({ mutationFn: () => api.deleteAssessment(id), ...options }),
    translate: useMutation({
      mutationFn: ({ lang, body }) => api.translateAssessment(id, lang, body),
      ...options,
    }),
    releaseResults: useMutation({ mutationFn: () => api.releaseResults(id), ...options }),
    grant: useMutation({ mutationFn: (body) => api.grantRetake(id, body), ...options }),
    revokeGrant: useMutation({ mutationFn: (grantId) => api.revokeGrant(id, grantId), ...options }),
  }
}

/** @param {string} id */
export function useGrants(id) {
  return useQuery({ queryKey: queryKeys.assessments.grants(id), queryFn: () => api.listGrants(id) })
}

/** @param {string} id @param {string | null | undefined} userId */
export function useEligibility(id, userId) {
  return useQuery({
    queryKey: queryKeys.assessments.eligibility(id, userId),
    queryFn: () => api.getEligibility(id, userId),
    enabled: Boolean(userId),
    retry: false,
  })
}

// ---- Attempts ---------------------------------------------------------------

/**
 * @param {import('@/api/endpoints/assessments').AttemptListParams} params
 * @param {{ enabled?: boolean }} [options]
 */
export function useAttempts(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.attempts.list(params),
    queryFn: () => api.listAttempts(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** @param {string | null | undefined} id */
export function useAttempt(id) {
  return useQuery({
    queryKey: queryKeys.attempts.detail(id),
    queryFn: () => api.getAttempt(id),
    enabled: Boolean(id),
  })
}

/** @param {string} id */
export function useAttemptMutations(id) {
  const invalidate = useInvalidateAssessments()
  const options = { onSuccess: invalidate }
  return {
    grade: useMutation({ mutationFn: (answers) => api.gradeAttempt(id, answers), ...options }),
    release: useMutation({ mutationFn: () => api.releaseAttempt(id), ...options }),
  }
}

/** Course options for list filters (drafts included). */
export function useCourseOptions() {
  const { data } = useCourses({ sort: 'title', pageSize: 100 })
  return (data?.data ?? []).map((c) => ({ value: c.id, label: c.title ?? c.slug }))
}
