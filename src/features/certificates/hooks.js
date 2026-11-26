import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/api/endpoints/certificates'
import { queryKeys } from '@/api/queryKeys'

/** @param {import('@/api/endpoints/certificates').CertificateListParams} params */
export function useCertificates(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.certificates.list(params),
    queryFn: () => api.listCertificates(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** @param {string | undefined} id */
export function useCertificate(id) {
  return useQuery({
    queryKey: queryKeys.certificates.detail(id ?? ''),
    queryFn: () => api.getCertificate(/** @type {string} */ (id)),
    enabled: Boolean(id),
  })
}

/** @param {string | null | undefined} enrolmentId */
export function useEnrolmentCertificate(enrolmentId) {
  return useQuery({
    queryKey: queryKeys.certificates.enrolment(enrolmentId ?? ''),
    queryFn: () => api.enrolmentCertificate(/** @type {string} */ (enrolmentId)),
    enabled: Boolean(enrolmentId),
  })
}

/** @param {string} courseId */
export function useCertificateSettings(courseId, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.certificates.settings(courseId),
    queryFn: () => api.getCourseSettings(courseId),
    enabled,
  })
}

export function useCertificateTemplates({ enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.certificateTemplates.list,
    queryFn: api.listTemplates,
    enabled,
  })
}

/** Certificates change the register, enrolment cards, course counts, templates' usage and the audit log. */
function useInvalidateCertificates() {
  const queryClient = useQueryClient()
  return () => {
    for (const key of [
      queryKeys.certificates.all,
      queryKeys.certificateTemplates.all,
      queryKeys.audit.all,
    ]) {
      queryClient.invalidateQueries({ queryKey: key })
    }
  }
}

export function useIssueCertificate() {
  const onSuccess = useInvalidateCertificates()
  return useMutation({ mutationFn: api.issueCertificate, onSuccess })
}

export function useReissueCertificate() {
  const onSuccess = useInvalidateCertificates()
  return useMutation({
    mutationFn: ({ id, ...body }) => api.reissueCertificate(id, body),
    onSuccess,
  })
}

export function useRevokeCertificate() {
  const onSuccess = useInvalidateCertificates()
  return useMutation({
    mutationFn: ({ id, reason }) => api.revokeCertificate(id, { reason }),
    onSuccess,
  })
}

/** @param {string} courseId */
export function useSaveCertificateSettings(courseId) {
  const onSuccess = useInvalidateCertificates()
  return useMutation({
    mutationFn: (body) => api.saveCourseSettings(courseId, body),
    onSuccess,
  })
}

export function useSaveTemplate() {
  const onSuccess = useInvalidateCertificates()
  return useMutation({
    mutationFn: ({ id, ...body }) => (id ? api.updateTemplate(id, body) : api.createTemplate(body)),
    onSuccess,
  })
}

export function useDeleteTemplate() {
  const onSuccess = useInvalidateCertificates()
  return useMutation({ mutationFn: api.deleteTemplate, onSuccess })
}
