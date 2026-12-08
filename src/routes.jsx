import { createBrowserRouter } from 'react-router-dom'
import { RedirectIfAuthenticated, RequireAuth, RequirePermission } from '@/auth/guards'
import { AppShell } from '@/components/AppShell'
import { FullPageLoader } from '@/components/FullPageLoader'
import { LoginPage } from '@/features/auth/LoginPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { Permissions } from '@/lib/permissions'

/**
 * Load a page module on demand (code splitting).
 * @param {() => Promise<Record<string, import('react').ComponentType<any>>>} load
 * @param {string} name export name
 * @param {object} [props] props for the component
 */
const page = (load, name, props) => async () => {
  const Component = (await load())[name]
  return { Component: props ? () => <Component {...props} /> : Component }
}

const auth = () => import('@/features/auth/publicPages')

/**
 * Public paths are opened from email links and must match the backend exactly.
 * Permission guards here mirror the sidebar menu in AppShell.
 */
export const routes = [
  {
    path: '/login',
    element: (
      <RedirectIfAuthenticated>
        <LoginPage />
      </RedirectIfAuthenticated>
    ),
  },
  { path: '/forgot-password', lazy: page(auth, 'ForgotPasswordPage') },
  { path: '/reset-password', lazy: page(auth, 'SetPasswordPage', { mode: 'reset' }) },
  { path: '/accept-invite', lazy: page(auth, 'SetPasswordPage', { mode: 'invite' }) },
  { path: '/confirm-email-change', lazy: page(auth, 'ConfirmEmailChangePage') },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <DashboardPage /> },
          {
            path: 'account',
            lazy: page(() => import('@/features/account/AccountPage'), 'AccountPage'),
          },
          {
            element: <RequirePermission permission={Permissions.USERS_READ} />,
            children: [
              {
                path: 'users',
                lazy: page(() => import('@/features/users/UsersListPage'), 'UsersListPage'),
              },
              {
                path: 'users/:id',
                lazy: page(() => import('@/features/users/UserDetailPage'), 'UserDetailPage'),
              },
              {
                path: 'roles',
                lazy: page(() => import('@/features/roles/RolesPage'), 'RolesPage'),
              },
            ],
          },
          {
            element: <RequirePermission permission={Permissions.COURSES_READ} />,
            children: [
              {
                path: 'courses',
                lazy: page(() => import('@/features/courses/CoursesListPage'), 'CoursesListPage'),
              },
              {
                path: 'courses/:id',
                lazy: page(() => import('@/features/courses/CourseEditorPage'), 'CourseEditorPage'),
              },
              {
                path: 'media',
                lazy: page(() => import('@/features/media/MediaLibraryPage'), 'MediaLibraryPage'),
              },
              {
                path: 'languages',
                lazy: page(() => import('@/features/languages/LanguagesPage'), 'LanguagesPage'),
              },
              {
                path: 'languages/:code',
                lazy: page(
                  () => import('@/features/languages/TranslationStatusPage'),
                  'TranslationStatusPage',
                ),
              },
              {
                path: 'app-text',
                lazy: page(() => import('@/features/languages/AppTextPage'), 'AppTextPage'),
              },
            ],
          },
          {
            element: <RequirePermission permission={Permissions.ENROLMENTS_READ} />,
            children: [
              {
                path: 'enrolments',
                lazy: page(() => import('@/features/enrolments/EnrolmentsPage'), 'EnrolmentsPage'),
              },
              {
                path: 'enrolments/:id',
                lazy: page(
                  () => import('@/features/enrolments/EnrolmentDetailPage'),
                  'EnrolmentDetailPage',
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission={Permissions.PAYMENTS_READ} />,
            children: [
              {
                path: 'payments',
                lazy: page(() => import('@/features/payments/PaymentsPage'), 'PaymentsPage'),
              },
              {
                path: 'orders',
                lazy: page(() => import('@/features/store/OrdersPage'), 'OrdersPage'),
              },
              {
                path: 'orders/:id',
                lazy: page(() => import('@/features/store/OrderDetailPage'), 'OrderDetailPage'),
              },
              {
                path: 'coupons',
                lazy: page(() => import('@/features/store/CouponsPage'), 'CouponsPage'),
              },
            ],
          },
          {
            element: <RequirePermission permission={Permissions.NOTIFICATIONS_READ} />,
            children: [
              {
                path: 'emails',
                lazy: page(() => import('@/features/notifications/EmailLogPage'), 'EmailLogPage'),
              },
              {
                path: 'emails/templates',
                lazy: page(
                  () => import('@/features/notifications/EmailTemplatesPage'),
                  'EmailTemplatesPage',
                ),
              },
              {
                path: 'emails/templates/:key',
                lazy: page(
                  () => import('@/features/notifications/EmailTemplateEditorPage'),
                  'EmailTemplateEditorPage',
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission={Permissions.CERTIFICATES_READ} />,
            children: [
              {
                path: 'certificates',
                lazy: page(
                  () => import('@/features/certificates/CertificatesPage'),
                  'CertificatesPage',
                ),
              },
              {
                path: 'certificates/templates',
                lazy: page(() => import('@/features/certificates/TemplatesPage'), 'TemplatesPage'),
              },
              {
                path: 'certificates/:id',
                lazy: page(
                  () => import('@/features/certificates/CertificateDetailPage'),
                  'CertificateDetailPage',
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission={Permissions.ASSESSMENTS_READ} />,
            children: [
              {
                path: 'assessments',
                lazy: page(
                  () => import('@/features/assessments/AssessmentsPage'),
                  'AssessmentsPage',
                ),
              },
              {
                path: 'assessments/:id',
                lazy: page(
                  () => import('@/features/assessments/AssessmentEditorPage'),
                  'AssessmentEditorPage',
                ),
              },
              {
                path: 'question-banks',
                lazy: page(
                  () => import('@/features/assessments/QuestionBanksPage'),
                  'QuestionBanksPage',
                ),
              },
              {
                path: 'question-banks/:id',
                lazy: page(
                  () => import('@/features/assessments/QuestionBankPage'),
                  'QuestionBankPage',
                ),
              },
              {
                path: 'attempts',
                lazy: page(() => import('@/features/assessments/AttemptsPage'), 'AttemptsPage'),
              },
              {
                path: 'attempts/:id',
                lazy: page(
                  () => import('@/features/assessments/AttemptDetailPage'),
                  'AttemptDetailPage',
                ),
              },
            ],
          },
          {
            element: <RequirePermission permission={Permissions.PAGES_MANAGE} />,
            children: [
              {
                path: 'pages',
                lazy: page(() => import('@/features/pages/PagesListPage'), 'PagesListPage'),
              },
              {
                path: 'pages/:slug',
                lazy: page(() => import('@/features/pages/PageEditorPage'), 'PageEditorPage'),
              },
              {
                path: 'faqs',
                lazy: page(() => import('@/features/faqs/FaqsPage'), 'FaqsPage'),
              },
            ],
          },
          {
            element: <RequirePermission permission={Permissions.SUPPORT_MANAGE} />,
            children: [
              {
                path: 'support',
                lazy: page(() => import('@/features/support/SupportInboxPage'), 'SupportInboxPage'),
              },
              {
                path: 'support/:id',
                lazy: page(() => import('@/features/support/TicketDetailPage'), 'TicketDetailPage'),
              },
            ],
          },
          {
            element: <RequirePermission permission={Permissions.REPORTS_READ} />,
            children: [
              {
                path: 'reports',
                lazy: page(() => import('@/features/reports/ReportsPage'), 'ReportsPage'),
              },
            ],
          },
          {
            element: <RequirePermission permission={Permissions.AUDIT_READ} />,
            children: [
              {
                path: 'audit-logs',
                lazy: page(() => import('@/features/audit/AuditLogPage'), 'AuditLogPage'),
              },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes, {
  hydrateFallbackElement: <FullPageLoader />,
})
