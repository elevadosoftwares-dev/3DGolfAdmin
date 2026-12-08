import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Copy, MoreHorizontal, RotateCcw, Archive, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorCodes, toApiError } from '@/api/errors'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CourseStatusBadge } from '@/components/contentBadges'
import { FormField, SubmitButton } from '@/components/form'
import { LanguageSelect } from '@/components/LanguageSelect'
import { PageHeader } from '@/components/PageHeader'
import { ErrorState } from '@/components/states'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { languageName, pickTitle, SLUG_MESSAGE, SLUG_PATTERN } from '@/lib/content'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { useAdminLanguages } from '@/features/languages/hooks'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { CourseContentTab } from './CourseContentTab'
import { CourseDetailsTab } from './CourseDetailsTab'
import { CourseHistoryTab } from './CourseHistoryTab'
import { CourseCertificateTab } from './CourseCertificateTab'
import { CourseAnnouncementsTab } from './CourseAnnouncementsTab'
import { CourseStaffTab } from './CourseStaffTab'
import { CoursePricingTab } from './CoursePricingTab'
import { CoursePublishingTab } from './CoursePublishingTab'
import { CourseEnrolments } from '@/features/enrolments/EnrolmentsSection'
import { CourseAssessments } from '@/features/assessments/CourseAssessments'
import { useMe } from '@/auth/authContext'
import { hasPermission } from '@/lib/permissions'
import { useCourse, useCourseMutation, useDeleteCourse, useDuplicateCourse } from './hooks'
import { courseAction } from '@/api/endpoints/courses'

const TABS = [
  { value: 'content', label: 'Content', Component: CourseContentTab },
  { value: 'details', label: 'Details', Component: CourseDetailsTab },
  { value: 'pricing', label: 'Pricing', Component: CoursePricingTab },
  { value: 'publishing', label: 'Publishing', Component: CoursePublishingTab },
  { value: 'history', label: 'Versions', Component: CourseHistoryTab },
  {
    value: 'students',
    label: 'Students',
    Component: CourseEnrolments,
    permission: Permissions.ENROLMENTS_READ,
  },
  {
    value: 'assessments',
    label: 'Assessments',
    Component: CourseAssessments,
    permission: Permissions.ASSESSMENTS_READ,
  },
  {
    value: 'certificate',
    label: 'Certificate',
    Component: CourseCertificateTab,
    permission: Permissions.CERTIFICATES_READ,
  },
  {
    value: 'announcements',
    label: 'Announcements',
    Component: CourseAnnouncementsTab,
    permission: Permissions.ANNOUNCEMENTS_MANAGE,
  },
  {
    value: 'staff',
    label: 'Instructors',
    Component: CourseStaffTab,
    permission: Permissions.USERS_READ,
  },
]

/**
 * Every language that has any text in the draft (course, module or lesson).
 * @param {import('@/api/types').CourseDetail} course
 */
function draftLanguages(course) {
  const codes = new Set(Object.keys(course.translations))
  for (const m of course.modules) {
    Object.keys(m.translations).forEach((c) => codes.add(c))
    for (const l of m.lessons) Object.keys(l.translations).forEach((c) => codes.add(c))
  }
  return [...codes].sort()
}

/** @param {{ course: import('@/api/types').CourseDetail, open: boolean, onOpenChange: (open: boolean) => void }} props */
function DuplicateDialog({ course, open, onOpenChange }) {
  const navigate = useNavigate()
  const mutation = useDuplicateCourse(course.id)
  const [slug, setSlug] = useState(`${course.slug}-copy`.slice(0, 120))
  const [error, setError] = useState('')

  const onSubmit = async (event) => {
    event.preventDefault()
    const value = slug.trim().toLowerCase()
    if (!SLUG_PATTERN.test(value)) return setError(SLUG_MESSAGE)
    try {
      const copy = await mutation.mutateAsync({ slug: value })
      toast.success('Course duplicated as a new draft')
      onOpenChange(false)
      navigate(`/courses/${copy.id}`)
    } catch (err) {
      const apiError = toApiError(err)
      if (!apiError.sessionEnded) setError(apiError.details[0]?.message ?? apiError.message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Duplicate course</DialogTitle>
          <DialogDescription>
            Copies the draft (text, modules, lessons, files and prices) into a new unpublished
            course.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <FormField id="duplicate-slug" label="URL name of the copy" error={error}>
            <Input value={slug} maxLength={120} onChange={(e) => setSlug(e.target.value)} />
          </FormField>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={mutation.isPending}>
                Cancel
              </Button>
            </DialogClose>
            <SubmitButton pending={mutation.isPending}>Duplicate</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** @param {{ course: import('@/api/types').CourseDetail }} props */
function CourseActions({ course }) {
  const navigate = useNavigate()
  const canManage = usePermission(Permissions.COURSES_MANAGE)
  const canPublish = usePermission(Permissions.COURSES_PUBLISH)
  const [dialog, setDialog] = useState(
    /** @type {null | 'duplicate' | 'archive' | 'delete'} */ (null),
  )
  const archive = useCourseMutation(course.id, (action) => courseAction(course.id, action))
  const remove = useDeleteCourse(course.id)
  const archived = course.status === 'archived'

  if (!canManage && !canPublish) return null

  const onRestore = async () => {
    try {
      await archive.mutateAsync('restore')
      toast.success('Course restored')
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
            <MoreHorizontal aria-hidden="true" /> More
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {canManage && (
            <DropdownMenuItem onSelect={() => setDialog('duplicate')}>
              <Copy aria-hidden="true" /> Duplicate
            </DropdownMenuItem>
          )}
          {canPublish &&
            (archived ? (
              <DropdownMenuItem onSelect={onRestore}>
                <RotateCcw aria-hidden="true" /> Restore
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => setDialog('archive')}>
                <Archive aria-hidden="true" /> Archive
              </DropdownMenuItem>
            ))}
          {canManage && !course.firstPublishedAt && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setDialog('delete')}>
                <Trash2 aria-hidden="true" /> Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {dialog === 'duplicate' && (
        <DuplicateDialog course={course} open onOpenChange={() => setDialog(null)} />
      )}
      <ConfirmDialog
        open={dialog === 'archive'}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Archive this course?"
        description="New students can no longer find or buy it. Published versions are kept, and you can restore the course later."
        confirmLabel="Archive course"
        pending={archive.isPending}
        onConfirm={async () => {
          try {
            await archive.mutateAsync('archive')
            toast.success('Course archived')
          } catch (error) {
            toastApiError(error)
            throw error
          }
        }}
      />
      <ConfirmDialog
        open={dialog === 'delete'}
        onOpenChange={(open) => !open && setDialog(null)}
        title="Delete this course?"
        description="The draft, its modules, lessons and prices are deleted. Uploaded files stay in the media library. This cannot be undone."
        confirmLabel="Delete course"
        destructive
        pending={remove.isPending}
        onConfirm={async () => {
          try {
            await remove.mutateAsync()
            toast.success('Course deleted')
            navigate('/courses', { replace: true })
          } catch (error) {
            toastApiError(error)
            throw error
          }
        }}
      />
    </>
  )
}

function EditorSkeleton() {
  return (
    <div className="grid gap-4" aria-busy="true" aria-label="Loading course">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-5 w-1/3" />
      <Skeleton className="h-10 w-full max-w-md" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

/** `/courses/:id`: the course editor. Tab and editing language are kept in `?tab=` and `?lang=`. */
export function CourseEditorPage() {
  const { id } = useParams()
  const { data: course, isPending, isError, error, refetch } = useCourse(id)
  const { data: languages = [] } = useAdminLanguages()
  const [searchParams, setSearchParams] = useSearchParams()
  const me = useMe()
  const tabs = TABS.filter((t) => hasPermission(me, t.permission))

  if (isPending) return <EditorSkeleton />
  if (isError) {
    if (toApiError(error).code === ErrorCodes.NOT_FOUND || toApiError(error).status === 400) {
      return <NotFoundPage />
    }
    return <ErrorState error={error} onRetry={() => refetch()} title="Could not load the course" />
  }

  const requestedTab = searchParams.get('tab')
  const tab = tabs.some((t) => t.value === requestedTab) ? requestedTab : 'content'
  const lang = searchParams.get('lang') || course.fallbackLanguageCode
  const setParam = (key, value, defaultValue) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === defaultValue) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true },
    )

  const title = pickTitle(course.translations, lang, course.fallbackLanguageCode)
  const translated = draftLanguages(course)
  const hasCourseText = Boolean(course.translations[lang])

  return (
    <>
      <Link
        to="/courses"
        className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Courses
      </Link>
      <PageHeader
        title={title?.title ?? course.slug}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <CourseStatusBadge status={course.status} />
            <span className="font-mono text-sm">{course.slug}</span>
          </span>
        }
        actions={<CourseActions course={course} />}
      />

      {course.status === 'archived' && (
        <Alert className="mb-4">
          <AlertDescription>
            This course is archived: new students cannot find it. Restore it from More to publish
            again.
          </AlertDescription>
        </Alert>
      )}

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <LanguageSelect
          id="editing-language"
          label="Editing language"
          value={lang}
          onChange={(code) => setParam('lang', code, course.fallbackLanguageCode)}
          languages={languages}
          translated={translated}
          fallback={course.fallbackLanguageCode}
        />
        {!hasCourseText && (
          <p className="pb-2 text-sm text-warning">
            No {languageName(lang, languages)} course title yet. Add it under Details.
          </p>
        )}
      </div>

      <Tabs value={tab} onValueChange={(value) => setParam('tab', value, 'content')}>
        <TabsList className="mb-4 grid w-full grid-cols-3 gap-1 group-data-[orientation=horizontal]/tabs:h-auto sm:inline-flex sm:w-fit sm:gap-0">
          {tabs.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="h-8">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map(({ value, Component }) => (
          <TabsContent key={value} value={value}>
            <Component course={course} lang={lang} languages={languages} />
          </TabsContent>
        ))}
      </Tabs>
    </>
  )
}
