/**
 * Question banks, assessments, attempts and retake overrides
 * (`/api/admin/question-banks`, `/api/admin/assessments`, `/api/admin/attempts`).
 * @module api/endpoints/assessments
 */
import { http } from '../client'

const enc = encodeURIComponent
const data = (r) => r.data
const bank = (id) => `/api/admin/question-banks/${enc(id)}`
const assessment = (id) => `/api/admin/assessments/${enc(id)}`
const attempt = (id) => `/api/admin/attempts/${enc(id)}`

// ---- Question banks ---------------------------------------------------------

/**
 * @param {{ q?: string, courseId?: string, page?: number, pageSize?: number }} params
 * @returns {Promise<import('../types').Paginated<import('../types').QuestionBank>>}
 */
export const listBanks = (params) => http.get('/api/admin/question-banks', { params }).then(data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').QuestionBankDetail>}
 */
export const getBank = (id) => http.get(bank(id)).then(data)

/**
 * @param {{ title: string, description?: string | null, courseId?: string | null }} body
 * @returns {Promise<import('../types').QuestionBankDetail>}
 */
export const createBank = (body) => http.post('/api/admin/question-banks', body).then(data)

/**
 * @param {string} id
 * @param {{ title?: string, description?: string | null, courseId?: string | null }} body
 * @returns {Promise<import('../types').QuestionBankDetail>}
 */
export const updateBank = (id, body) => http.patch(bank(id), body).then(data)

/** @param {string} id */
export const deleteBank = (id) => http.delete(bank(id)).then(() => undefined)

/**
 * @param {string} bankId
 * @param {import('../types').QuestionInput} body
 * @returns {Promise<import('../types').Question>}
 */
export const createQuestion = (bankId, body) =>
  http.post(`${bank(bankId)}/questions`, body).then(data)

/**
 * @param {string} bankId
 * @param {string} questionId
 * @param {Partial<import('../types').QuestionInput>} body
 * @returns {Promise<import('../types').Question>}
 */
export const updateQuestion = (bankId, questionId, body) =>
  http.patch(`${bank(bankId)}/questions/${enc(questionId)}`, body).then(data)

/**
 * Saves a question in another language (an empty prompt removes it). `options` are the
 * answer labels in the options' order; true/false questions don't need them.
 * @param {string} bankId
 * @param {string} questionId
 * @param {string} lang
 * @param {{ prompt: string, explanation?: string | null, options?: string[] }} body
 * @returns {Promise<import('../types').Question>}
 */
export const translateQuestion = (bankId, questionId, lang, body) =>
  http
    .put(`${bank(bankId)}/questions/${enc(questionId)}/translations/${enc(lang)}`, body)
    .then(data)

/**
 * @param {string} bankId
 * @param {string} questionId
 */
export const deleteQuestion = (bankId, questionId) =>
  http.delete(`${bank(bankId)}/questions/${enc(questionId)}`).then(() => undefined)

/**
 * @param {string} bankId
 * @param {string[]} questionIds every question of the bank, in the new order
 * @returns {Promise<import('../types').QuestionBankDetail>}
 */
export const reorderQuestions = (bankId, questionIds) =>
  http.put(`${bank(bankId)}/questions/order`, { questionIds }).then(data)

// ---- Assessments ------------------------------------------------------------

/**
 * @param {{ q?: string, courseId?: string, status?: import('../types').AssessmentStatus, page?: number, pageSize?: number }} params
 * @returns {Promise<import('../types').Paginated<import('../types').Assessment>>}
 */
export const listAssessments = (params) => http.get('/api/admin/assessments', { params }).then(data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').AssessmentDetail>}
 */
export const getAssessment = (id) => http.get(assessment(id)).then(data)

/**
 * @param {{ courseId: string, title: string } & Partial<import('../types').AssessmentSettings>} body
 * @returns {Promise<import('../types').AssessmentDetail>}
 */
export const createAssessment = (body) => http.post('/api/admin/assessments', body).then(data)

/**
 * @param {string} id
 * @param {Partial<import('../types').AssessmentSettings>} body
 * @returns {Promise<import('../types').AssessmentDetail>}
 */
export const updateAssessment = (id, body) => http.patch(assessment(id), body).then(data)

/**
 * @param {string} id
 * @param {string[]} questionIds in order
 * @returns {Promise<import('../types').AssessmentDetail>}
 */
export const setAssessmentQuestions = (id, questionIds) =>
  http.put(`${assessment(id)}/questions`, { questionIds }).then(data)

/**
 * @param {string} id
 * @param {'publish' | 'unpublish' | 'archive'} action
 * @returns {Promise<import('../types').AssessmentDetail>}
 */
export const assessmentAction = (id, action) => http.post(`${assessment(id)}/${action}`).then(data)

/**
 * Saves the title and instructions in another language (both empty removes it).
 * @param {string} id
 * @param {string} lang
 * @param {{ title: string, instructions?: string | null }} body
 * @returns {Promise<import('../types').Assessment>}
 */
export const translateAssessment = (id, lang, body) =>
  http.put(`${assessment(id)}/translations/${enc(lang)}`, body).then(data)

/** @param {string} id */
export const deleteAssessment = (id) => http.delete(assessment(id)).then(() => undefined)

/**
 * Shows hidden results (visibility `none`) of every graded attempt.
 * @param {string} id
 * @returns {Promise<{ released: number }>}
 */
export const releaseResults = (id) => http.post(`${assessment(id)}/release-results`).then(data)

/**
 * @param {string} id
 * @param {string} userId
 * @returns {Promise<import('../types').Eligibility>}
 */
export const getEligibility = (id, userId) =>
  http.get(`${assessment(id)}/eligibility`, { params: { userId } }).then(data)

/**
 * @param {string} id
 * @param {{ userId?: string }} [params]
 * @returns {Promise<{ data: import('../types').RetakeGrant[] }>}
 */
export const listGrants = (id, params = {}) =>
  http.get(`${assessment(id)}/retake-grants`, { params }).then(data)

/**
 * @param {string} id
 * @param {{ userId: string, reason: string, waiveWait?: boolean, waiveFee?: boolean, expiresAt?: string | null }} body
 * @returns {Promise<import('../types').RetakeGrant>}
 */
export const grantRetake = (id, body) =>
  http.post(`${assessment(id)}/retake-grants`, body).then(data)

/**
 * @param {string} id
 * @param {string} grantId
 * @returns {Promise<import('../types').RetakeGrant>}
 */
export const revokeGrant = (id, grantId) =>
  http.post(`${assessment(id)}/retake-grants/${enc(grantId)}/revoke`).then(data)

// ---- Attempts ---------------------------------------------------------------

/**
 * @typedef {object} AttemptListParams
 * @property {import('../types').AttemptFilterStatus} [status]
 * @property {string} [assessmentId]
 * @property {string} [userId]
 * @property {string} [courseId]
 * @property {string} [q] student name/email or assessment title
 * @property {'newest' | 'oldest'} [sort]
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * @param {AttemptListParams} params
 * @returns {Promise<import('../types').Paginated<import('../types').Attempt>>}
 */
export const listAttempts = (params) => http.get('/api/admin/attempts', { params }).then(data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').AttemptDetail>}
 */
export const getAttempt = (id) => http.get(attempt(id)).then(data)

/**
 * @param {string} id
 * @param {{ questionId: string, points: number, comment?: string | null }[]} answers
 * @returns {Promise<import('../types').AttemptDetail>}
 */
export const gradeAttempt = (id, answers) =>
  http.post(`${attempt(id)}/grade`, { answers }).then(data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').AttemptDetail>}
 */
export const releaseAttempt = (id) => http.post(`${attempt(id)}/release`).then(data)
