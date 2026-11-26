import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Lock, Plus } from 'lucide-react'
import { PublishStateBadge } from '@/components/contentBadges'
import { FormattedDate } from '@/components/FormattedDate'
import { FormField, SubmitButton } from '@/components/form'
import { LanguageSelect } from '@/components/LanguageSelect'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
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
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { slugify } from '@/lib/content'
import { DATE_ONLY } from '@/lib/dates'
import { handleFormError } from '@/lib/formErrors'
import { slugSchema, titleSchema } from '@/features/courses/CourseFormFields'
import { useCreatePage, usePages } from './hooks'
import { usePlatformLanguages } from './usePlatformLanguages'

const COLUMNS = 3

const SYSTEM_TITLES = {
  'privacy-policy': 'Privacy policy',
  terms: 'Terms and conditions',
  'refund-policy': 'Refund policy',
}

/** @param {import('@/api/types').PageListItem} page */
function pageTitle(page) {
  return page.translations[0]?.draftTitle ?? SYSTEM_TITLES[page.slug] ?? page.slug
}

const schema = z.object({ title: titleSchema, slug: slugSchema, languageCode: z.string().min(1) })

function CreatePageForm({ onDone }) {
  const navigate = useNavigate()
  const mutation = useCreatePage()
  const { languages, defaultCode } = usePlatformLanguages()
  const [slugEdited, setSlugEdited] = useState(false)
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    values: { title: '', slug: '', languageCode: defaultCode ?? '' },
    resetOptions: { keepDirtyValues: true },
  })

  const onSubmit = async (values) => {
    try {
      const page = await mutation.mutateAsync({ ...values, body: '' })
      toast.success('Page created as a draft')
      onDone()
      navigate(`/pages/${page.slug}?lang=${values.languageCode}`)
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: ['title', 'slug', 'languageCode'],
        codeFields: { SLUG_TAKEN: 'slug', LANGUAGE_NOT_AVAILABLE: 'languageCode' },
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <FormField id="page-title" label="Title" error={errors.title?.message}>
        <Input
          autoComplete="off"
          {...register('title', {
            onChange: (e) => !slugEdited && setValue('slug', slugify(e.target.value)),
          })}
        />
      </FormField>
      <FormField
        id="page-slug"
        label="URL name"
        error={errors.slug?.message}
        description="The student portal shows the page at /pages/<URL name>."
      >
        <Input autoComplete="off" {...register('slug', { onChange: () => setSlugEdited(true) })} />
      </FormField>
      <Controller
        control={control}
        name="languageCode"
        render={({ field }) => (
          <LanguageSelect
            id="page-language"
            label="Language"
            value={field.value}
            onChange={field.onChange}
            languages={languages}
          />
        )}
      />
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>Create page</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/** @param {{ page: import('@/api/types').PageListItem }} props */
function TranslationBadges({ page }) {
  if (page.translations.length === 0) {
    return <span className="text-sm text-muted-foreground">No content yet</span>
  }
  return (
    <span className="flex flex-wrap gap-1.5">
      {page.translations.map((t) => (
        <PublishStateBadge
          key={t.languageCode}
          published={t.isPublished}
          changed={t.hasUnpublishedChanges}
          label={t.languageCode.toUpperCase()}
        />
      ))}
    </span>
  )
}

/** `/pages`: policy pages and other content pages shown in the student portal. */
export function PagesListPage() {
  const { data, isPending, isError, error, refetch } = usePages()
  const [createOpen, setCreateOpen] = useState(false)

  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load pages" />
  ) : data?.length === 0 ? (
    <EmptyState title="No pages yet" />
  ) : null

  return (
    <>
      <PageHeader
        title="Pages"
        description="Privacy policy, terms, refund policy and other pages in the student portal."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden="true" /> New page
          </Button>
        }
      />

      <MobileList label="Pages" isPending={isPending} state={state}>
        {data?.map((page) => (
          <MobileListItem key={page.id} to={`/pages/${page.slug}`}>
            <span className="flex items-center gap-2 font-medium wrap-anywhere">
              {pageTitle(page)}
              {page.isSystem && (
                <Lock className="size-3.5 text-muted-foreground" aria-label="Required page" />
              )}
            </span>
            <span className="font-mono text-xs text-muted-foreground">{page.slug}</span>
            <TranslationBadges page={page} />
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden rounded-lg border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Page</TableHead>
              <TableHead>Languages</TableHead>
              <TableHead className="hidden lg:table-cell">Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={COLUMNS} />
            ) : state ? (
              <TableMessageRow columns={COLUMNS}>{state}</TableMessageRow>
            ) : (
              data.map((page) => (
                <TableRow key={page.id}>
                  <TableCell className="max-w-72">
                    <Link
                      to={`/pages/${page.slug}`}
                      className="touch-target flex items-center gap-2 font-medium text-primary underline-offset-4 hover:underline"
                    >
                      <span className="truncate">{pageTitle(page)}</span>
                      {page.isSystem && (
                        <Lock
                          className="size-3.5 shrink-0 text-muted-foreground"
                          aria-label="Required page"
                        />
                      )}
                    </Link>
                    <span className="block truncate font-mono text-xs text-muted-foreground">
                      {page.slug}
                    </span>
                  </TableCell>
                  <TableCell>
                    <TranslationBadges page={page} />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <FormattedDate value={page.updatedAt} options={DATE_ONLY} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New page</DialogTitle>
            <DialogDescription>
              Write the content next. It stays a draft until you publish it.
            </DialogDescription>
          </DialogHeader>
          {createOpen && <CreatePageForm onDone={() => setCreateOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  )
}
