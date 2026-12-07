import { adminAuth } from '@/api/endpoints/auth'

/**
 * Settings shared by the admin panel's email-link pages (reset password, invitation,
 * email change). Student links open the student app (the API's USER_APP_URL).
 */
export const ADMIN_LINKS = {
  api: adminAuth,
  label: 'Admin',
  /** where "back" links go */
  home: { to: '/login', label: 'Back to login' },
  forgotPath: '/forgot-password',
  /** where to go after setting a password */
  afterPassword: '/login',
  accountName: '3D Golf admin account',
}
