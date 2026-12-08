/**
 * Courses, modules, lessons, prices, publishing and versions (`/api/admin/courses`).
 * Almost every change returns the full course draft (`CourseDetail`); creating a module or
 * lesson returns `{ id, course }`.
 * @module api/endpoints/courses
 */
import { http } from '../client'

const enc = encodeURIComponent
const c = (id) => `/api/admin/courses/${enc(id)}`
const data = (r) => r.data

/**
 * @typedef {object} CourseListParams
 * @property {string} [q]
 * @property {import('../types').CourseStatus} [status]
 * @property {string} [language] language for the titles in the list
 * @property {'updated' | 'newest' | 'title'} [sort]
 * @property {number} [page]
 * @property {number} [pageSize]
 */

/**
 * @param {CourseListParams} params
 * @returns {Promise<import('../types').Paginated<import('../types').CourseListItem>>}
 */
export const listCourses = (params) => http.get('/api/admin/courses', { params }).then(data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').CourseDetail>}
 */
export const getCourse = (id) => http.get(c(id)).then(data)

/**
 * @param {{ slug: string, title: string, summary?: string | null, description?: string | null, fallbackLanguageCode?: string, accessDurationDays?: number | null }} body
 * @returns {Promise<import('../types').CourseDetail>}
 */
export const createCourse = (body) => http.post('/api/admin/courses', body).then(data)

/**
 * @param {string} id
 * @param {{ slug?: string, fallbackLanguageCode?: string, accessDurationDays?: number | null, coverImageId?: string | null }} body
 */
export const updateCourse = (id, body) => http.patch(c(id), body).then(data)

/** Only courses that were never published can be deleted. @param {string} id */
export const deleteCourse = (id) => http.delete(c(id)).then(() => undefined)

/**
 * @param {string} id
 * @param {string} lang
 * @param {{ title: string, summary?: string | null, description?: string | null }} body
 */
export const saveCourseTranslation = (id, lang, body) =>
  http.put(`${c(id)}/translations/${enc(lang)}`, body).then(data)

/** Removes a language from the whole draft. @param {string} id @param {string} lang */
export const removeCourseLanguage = (id, lang) =>
  http.delete(`${c(id)}/translations/${enc(lang)}`).then(data)

/**
 * Replaces all prices.
 * @param {string} id
 * @param {import('../types').Price[]} prices
 */
export const setPrices = (id, prices) => http.put(`${c(id)}/prices`, { prices }).then(data)

/** @param {string} id @param {{ slug: string }} body */
export const duplicateCourse = (id, body) => http.post(`${c(id)}/duplicate`, body).then(data)

/** @param {string} id @param {'archive' | 'restore'} action */
export const courseAction = (id, action) => http.post(`${c(id)}/${action}`).then(data)

// ---- Publishing --------------------------------------------------------------

/**
 * @param {string} id
 * @param {string} language
 * @returns {Promise<import('../types').CoursePreview>}
 */
export const previewCourse = (id, language) =>
  http.get(`${c(id)}/preview`, { params: { language } }).then(data)

/**
 * All-or-nothing. Fails with `PUBLISH_BLOCKED` (422); `error.data[lang].errors` lists the problems.
 * @param {string} id
 * @param {{ languages: string[], changeNote?: string }} body
 * @returns {Promise<{ versions: import('../types').PublishedVersion[], course: import('../types').CourseDetail }>}
 */
export const publishCourse = (id, body) => http.post(`${c(id)}/publish`, body).then(data)

/** @param {string} id @param {{ languages: string[] }} body */
export const unpublishCourse = (id, body) => http.post(`${c(id)}/unpublish`, body).then(data)

/**
 * @param {string} id
 * @returns {Promise<import('../types').CourseVersion[]>} newest first
 */
export const listVersions = (id) => http.get(`${c(id)}/versions`).then(data)

/**
 * @param {string} id
 * @param {string} versionId
 * @returns {Promise<import('../types').CourseVersion & { snapshot: import('../types').CourseSnapshot }>}
 */
export const getVersion = (id, versionId) =>
  http.get(`${c(id)}/versions/${enc(versionId)}`).then(data)

/**
 * What a student with this language preference sees. 404 `NOT_PUBLISHED` when nothing is live.
 * @param {string} id
 * @param {string} language
 * @returns {Promise<import('../types').LiveCourse>}
 */
export const getLiveCourse = (id, language) =>
  http.get(`${c(id)}/live`, { params: { language } }).then(data)

// ---- Modules -----------------------------------------------------------------

/**
 * @param {string} id
 * @param {{ languageCode: string, title: string, description?: string | null }} body
 * @returns {Promise<{ id: string, course: import('../types').CourseDetail }>}
 */
export const createModule = (id, body) => http.post(`${c(id)}/modules`, body).then(data)

/** @param {string} id @param {string[]} moduleIds */
export const reorderModules = (id, moduleIds) =>
  http.put(`${c(id)}/modules/order`, { moduleIds }).then(data)

/**
 * @param {string} id
 * @param {string} moduleId
 * @param {string} lang
 * @param {{ title: string, description?: string | null }} body
 */
export const saveModuleTranslation = (id, moduleId, lang, body) =>
  http.put(`${c(id)}/modules/${enc(moduleId)}/translations/${enc(lang)}`, body).then(data)

/** @param {string} id @param {string} moduleId @param {string} lang */
export const deleteModuleTranslation = (id, moduleId, lang) =>
  http.delete(`${c(id)}/modules/${enc(moduleId)}/translations/${enc(lang)}`).then(data)

/** Deletes the module and its lessons. @param {string} id @param {string} moduleId */
export const deleteModule = (id, moduleId) =>
  http.delete(`${c(id)}/modules/${enc(moduleId)}`).then(data)

/** @param {string} id @param {string} moduleId @param {string[]} lessonIds */
export const reorderLessons = (id, moduleId, lessonIds) =>
  http.put(`${c(id)}/modules/${enc(moduleId)}/lessons/order`, { lessonIds }).then(data)

// ---- Lessons -----------------------------------------------------------------

/**
 * @typedef {object} LessonContentInput
 * @property {string} title
 * @property {string | null} [summary]
 * @property {string | null} [body] Markdown, for text lessons
 * @property {string | null} [videoId]
 * @property {string | null} [documentId]
 */

/**
 * @param {string} id
 * @param {string} moduleId
 * @param {LessonContentInput & { type: import('../types').LessonType, estimatedMinutes?: number | null, languageCode: string }} body
 * @returns {Promise<{ id: string, course: import('../types').CourseDetail }>}
 */
export const createLesson = (id, moduleId, body) =>
  http.post(`${c(id)}/modules/${enc(moduleId)}/lessons`, body).then(data)

/**
 * @param {string} id
 * @param {string} lessonId
 * @param {{ type?: import('../types').LessonType, estimatedMinutes?: number | null, moduleId?: string }} body
 */
export const updateLesson = (id, lessonId, body) =>
  http.patch(`${c(id)}/lessons/${enc(lessonId)}`, body).then(data)

/** @param {string} id @param {string} lessonId */
export const deleteLesson = (id, lessonId) =>
  http.delete(`${c(id)}/lessons/${enc(lessonId)}`).then(data)

/**
 * @param {string} id
 * @param {string} lessonId
 * @param {string} lang
 * @param {LessonContentInput} body
 */
export const saveLessonTranslation = (id, lessonId, lang, body) =>
  http.put(`${c(id)}/lessons/${enc(lessonId)}/translations/${enc(lang)}`, body).then(data)

/** @param {string} id @param {string} lessonId @param {string} lang */
export const deleteLessonTranslation = (id, lessonId, lang) =>
  http.delete(`${c(id)}/lessons/${enc(lessonId)}/translations/${enc(lang)}`).then(data)

/**
 * Replaces the list. Save the lesson text in this language first.
 * @param {string} id
 * @param {string} lessonId
 * @param {string} lang
 * @param {{ assetId: string, title: string, downloadable: boolean }[]} resources
 */
export const setLessonResources = (id, lessonId, lang, resources) =>
  http
    .put(`${c(id)}/lessons/${enc(lessonId)}/translations/${enc(lang)}/resources`, { resources })
    .then(data)

/**
 * Replaces the list.
 * @param {string} id
 * @param {string} lessonId
 * @param {string} lang
 * @param {{ languageCode: string, assetId: string }[]} captions
 */
export const setLessonCaptions = (id, lessonId, lang, captions) =>
  http
    .put(`${c(id)}/lessons/${enc(lessonId)}/translations/${enc(lang)}/captions`, { captions })
    .then(data)

/**
 * @typedef {object} CourseStaffMember
 * @property {string} id
 * @property {string} firstName
 * @property {string} lastName
 * @property {string} email
 * @property {string} status
 * @property {string} role
 * @property {string} roleLabel
 * @property {boolean} limitedToAssigned their role only sees assigned courses
 * @property {string} assignedAt
 */

/**
 * Instructors and other staff assigned to the course.
 * @param {string} id
 * @returns {Promise<CourseStaffMember[]>}
 */
export const getCourseStaff = (id) => http.get(`${c(id)}/staff`).then(data)

/**
 * Replaces the course's staff (needs users.manage).
 * @param {string} id
 * @param {string[]} userIds
 * @returns {Promise<CourseStaffMember[]>}
 */
export const setCourseStaff = (id, userIds) => http.put(`${c(id)}/staff`, { userIds }).then(data)
