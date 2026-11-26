import { adminAuth, studentAuth } from '@/api/endpoints/auth'

/**
 * Who an email-link page is for. Admin and staff links open the admin panel's pages;
 * student links open `/student/*`, which stands in until the student app exists
 * (point the API's USER_APP_URL at `<this app>/student`).
 * @typedef {'admin' | 'student'} Audience
 */

export const AUDIENCES = {
  admin: {
    api: adminAuth,
    label: 'Admin',
    /** where "back" links go */
    home: { to: '/login', label: 'Back to login' },
    forgotPath: '/forgot-password',
    /** where to go after setting a password */
    afterPassword: '/login',
    accountName: '3D Golf admin account',
  },
  student: {
    api: studentAuth,
    label: 'Student',
    home: { to: '/student', label: 'Back to start' },
    forgotPath: '/student/forgot-password',
    afterPassword: '/student?done=password',
    accountName: '3D Golf account',
  },
}
