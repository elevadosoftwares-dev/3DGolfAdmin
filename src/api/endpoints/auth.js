/**
 * Public auth endpoints. None of these send a token.
 * Admin and staff accounts use `/api/admin/auth/*`; students use `/api/app/auth/*`
 * (the student pages under `/student` stand in until the student app exists).
 * @module api/endpoints/auth
 */
import { http } from '../client'

const PUBLIC = { skipAuth: true }

/**
 * The auth calls for one portal.
 * @param {'admin' | 'app'} portal
 */
export function authApi(portal) {
  const post = (path, body) =>
    http.post(`/api/${portal}/auth/${path}`, body, PUBLIC).then((r) => r.data)
  return {
    /**
     * @param {{ email: string, password: string }} body
     * @returns {Promise<import('../types').LoginResponse>}
     */
    login: (body) => post('login', body),
    /**
     * @param {{ email: string }} body
     * @returns {Promise<import('../types').MessageResponse>}
     */
    forgotPassword: (body) => post('forgot-password', body),
    /**
     * @param {{ token: string, password: string }} body
     * @returns {Promise<import('../types').MessageResponse>}
     */
    resetPassword: (body) => post('reset-password', body),
    /**
     * @param {{ token: string, password: string }} body
     * @returns {Promise<import('../types').MessageResponse>}
     */
    acceptInvite: (body) => post('accept-invite', body),
    /**
     * @param {{ token: string }} body
     * @returns {Promise<import('../types').MessageResponse>}
     */
    confirmEmailChange: (body) => post('confirm-email-change', body),
    /**
     * @param {{ token: string }} body
     * @returns {Promise<import('../types').MessageResponse>}
     */
    verifyEmail: (body) => post('verify-email', body),
    /**
     * @param {{ email: string }} body
     * @returns {Promise<import('../types').MessageResponse>}
     */
    resendVerification: (body) => post('resend-verification', body),
  }
}

export const adminAuth = authApi('admin')
export const studentAuth = authApi('app')

export const { login, forgotPassword, resetPassword, acceptInvite, confirmEmailChange } = adminAuth
