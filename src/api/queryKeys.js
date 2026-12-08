/**
 * TanStack Query keys, in one place so invalidation stays consistent.
 * @module api/queryKeys
 */
export const queryKeys = {
  me: ['me'],
  sessions: ['me', 'sessions'],
  /** Active languages from the public endpoint (preferences). */
  languages: ['languages'],
  /** All languages, inactive ones included (admin). */
  adminLanguages: ['admin-languages'],
  /** Translation progress: all languages, or one with what is missing. */
  translationStatus: {
    all: ['translation-status'],
    /** @param {string} code */
    detail: (code) => ['translation-status', code],
  },
  /** @param {string} language */
  appTexts: (language) => ['app-texts', language],
  users: {
    all: ['users'],
    /** @param {object} params */
    list: (params) => ['users', 'list', params],
    /** @param {string} id */
    detail: (id) => ['users', 'detail', id],
    /** @param {string} id */
    courses: (id) => ['users', 'courses', id],
    /** @param {string} id */
    settings: (id) => ['users', 'settings', id],
  },
  roles: ['roles'],
  permissions: ['permissions'],
  roleAreas: ['roles', 'areas'],
  dashboard: (params) => ['dashboard', params],
  audit: {
    all: ['audit'],
    /** @param {object} params */
    list: (params) => ['audit', params],
  },
  media: {
    all: ['media'],
    /** @param {object} params */
    list: (params) => ['media', 'list', params],
    /** @param {string} id */
    detail: (id) => ['media', 'detail', id],
    folders: ['media', 'folders'],
  },
  courses: {
    all: ['courses'],
    /** @param {object} params */
    list: (params) => ['courses', 'list', params],
    /** @param {string} id */
    detail: (id) => ['courses', 'detail', id],
    /** @param {string} id @param {string} language */
    preview: (id, language) => ['courses', 'preview', id, language],
    /** @param {string} id */
    versions: (id) => ['courses', 'versions', id],
    /** @param {string} id @param {string} versionId */
    version: (id, versionId) => ['courses', 'version', id, versionId],
    /** @param {string} id @param {string} language */
    live: (id, language) => ['courses', 'live', id, language],
    /** @param {string} id */
    staff: (id) => ['courses', 'staff', id],
  },
  pages: {
    all: ['pages'],
    list: ['pages', 'list'],
    /** @param {string} slug */
    detail: (slug) => ['pages', 'detail', slug],
  },
  faqs: ['faqs'],
  enrolments: {
    all: ['enrolments'],
    /** @param {object} params */
    list: (params) => ['enrolments', 'list', params],
    /** @param {string} id */
    detail: (id) => ['enrolments', 'detail', id],
  },
  banks: {
    all: ['banks'],
    /** @param {object} params */
    list: (params) => ['banks', 'list', params],
    /** @param {string} id */
    detail: (id) => ['banks', 'detail', id],
  },
  assessments: {
    all: ['assessments'],
    /** @param {object} params */
    list: (params) => ['assessments', 'list', params],
    /** @param {string} id */
    detail: (id) => ['assessments', 'detail', id],
    /** @param {string} id */
    grants: (id) => ['assessments', 'grants', id],
    /** @param {string} id @param {string} userId */
    eligibility: (id, userId) => ['assessments', 'eligibility', id, userId],
  },
  payments: {
    all: ['payments'],
    /** @param {object} params */
    list: (params) => ['payments', 'list', params],
  },
  certificates: {
    all: ['certificates'],
    /** @param {object} params */
    list: (params) => ['certificates', 'list', params],
    /** @param {string} id */
    detail: (id) => ['certificates', 'detail', id],
    /** @param {string} enrolmentId */
    enrolment: (enrolmentId) => ['certificates', 'enrolment', enrolmentId],
    /** @param {string} courseId */
    settings: (courseId) => ['certificates', 'settings', courseId],
  },
  notifications: {
    all: ['notifications'],
    /** @param {object} params */
    list: (params) => ['notifications', 'list', params],
    /** @param {string} id */
    detail: (id) => ['notifications', 'detail', id],
    summary: ['notifications', 'summary'],
    settings: ['notifications', 'settings'],
  },
  emailTemplates: {
    all: ['email-templates'],
    list: ['email-templates', 'list'],
    /** @param {string} key */
    detail: (key) => ['email-templates', 'detail', key],
  },
  announcements: {
    all: ['announcements'],
    /** @param {string} courseId @param {object} params */
    list: (courseId, params) => ['announcements', courseId, params],
  },
  certificateTemplates: {
    all: ['certificate-templates'],
    list: ['certificate-templates', 'list'],
  },
  orders: {
    all: ['orders'],
    /** @param {object} params */
    list: (params) => ['orders', 'list', params],
    /** @param {string} id */
    detail: (id) => ['orders', 'detail', id],
  },
  coupons: {
    all: ['coupons'],
    list: ['coupons', 'list'],
  },
  support: {
    all: ['support'],
    /** @param {object} params */
    list: (params) => ['support', 'list', params],
    /** @param {string} id */
    detail: (id) => ['support', 'detail', id],
    summary: ['support', 'summary'],
    staff: ['support', 'staff'],
    settings: ['support', 'settings'],
  },
  /** @param {string} report @param {object} params */
  reports: (report, params) => ['reports', report, params],
  attempts: {
    all: ['attempts'],
    /** @param {object} params */
    list: (params) => ['attempts', 'list', params],
    /** @param {string} id */
    detail: (id) => ['attempts', 'detail', id],
  },
}
