import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { MoreHorizontal, Plus } from 'lucide-react'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormField, SubmitButton } from '@/components/form'
import { MobileList, MobileListItem } from '@/components/MobileList'
import { PageHeader } from '@/components/PageHeader'
import { ProgressBar } from '@/components/ProgressBar'
import { EmptyState, ErrorState, TableMessageRow, TableSkeletonRows } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { LANGUAGE_CODE_PATTERN } from '@/lib/content'
import { handleFormError, toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import {
  useAdminLanguages,
  useCreateLanguage,
  useDeleteLanguage,
  useMakeDefaultLanguage,
  useTranslationStatus,
  useUpdateLanguage,
} from './hooks'

const COLUMNS = 6
const nameField = (label) =>
  z.string().trim().min(1, `Enter the ${label}`).max(100, 'Use at most 100 characters')

const schema = z.object({
  code: z.string().trim().regex(LANGUAGE_CODE_PATTERN, 'Use a language code like en, es or pt-BR'),
  name: nameField('English name'),
  nativeName: nameField('native name'),
  isActive: z.boolean(),
})

/**
 * Add a language, or edit one (`language` set; the code cannot change).
 * @param {{ language?: import('@/api/types').AdminLanguage, onDone: () => void }} props
 */
function LanguageForm({ language, onDone }) {
  const create = useCreateLanguage()
  const update = useUpdateLanguage()
  const navigate = useNavigate()
  const mutation = language ? update : create
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      code: language?.code ?? '',
      name: language?.name ?? '',
      nativeName: language?.nativeName ?? '',
      isActive: language?.isActive ?? true,
    },
  })

  const onSubmit = async (values) => {
    try {
      if (language) {
        await update.mutateAsync({
          code: language.code,
          name: values.name,
          nativeName: values.nativeName,
          ...(values.isActive !== language.isActive && { isActive: values.isActive }),
        })
        toast.success('Language updated')
      } else {
        await create.mutateAsync(values)
        toast.success(`${values.name} added`, {
          description: 'Translate the content and app text before students use it.',
          action: {
            label: 'See what to translate',
            onClick: () => navigate(`/languages/${encodeURIComponent(values.code)}`),
          },
        })
      }
      onDone()
    } catch (error) {
      handleFormError(error, {
        setError,
        fields: ['code', 'name', 'nativeName', 'isActive'],
        codeFields: { LANGUAGE_EXISTS: 'code', DEFAULT_LANGUAGE_REQUIRED: 'isActive' },
      })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <FormField
        id="language-code"
        label="Code"
        error={errors.code?.message}
        description="ISO code, e.g. en, es, pt-BR. Cannot be changed later."
      >
        <Input autoComplete="off" disabled={Boolean(language)} {...register('code')} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="language-name" label="Name in English" error={errors.name?.message}>
          <Input autoComplete="off" placeholder="Spanish" {...register('name')} />
        </FormField>
        <FormField id="language-native" label="Native name" error={errors.nativeName?.message}>
          <Input autoComplete="off" placeholder="Español" {...register('nativeName')} />
        </FormField>
      </div>
      <div className="grid gap-1.5">
        <div className="flex items-center gap-2">
          <Controller
            control={control}
            name="isActive"
            render={({ field }) => (
              <Checkbox
                id="language-active"
                className="touch-target"
                checked={field.value}
                disabled={language?.isDefault}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
            )}
          />
          <Label htmlFor="language-active">Active</Label>
        </div>
        <p className="text-sm text-muted-foreground">
          {language?.isDefault
            ? 'The default language is always active.'
            : 'Active languages can be chosen by users and used for new translations.'}
        </p>
        {errors.isActive && (
          <p className="text-sm font-medium text-destructive">{errors.isActive.message}</p>
        )}
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>
          {language ? 'Save changes' : 'Add language'}
        </SubmitButton>
      </DialogFooter>
    </form>
  )
}

/** @param {{ language: import('@/api/types').AdminLanguage }} props */
function LanguageBadges({ language }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {language.isDefault && <Badge>Default</Badge>}
      {language.isActive ? (
        <Badge variant="outline" className="border-transparent bg-success-soft text-success">
          Active
        </Badge>
      ) : (
        <Badge variant="outline" className="border-transparent bg-muted text-muted-foreground">
          Inactive
        </Badge>
      )}
    </span>
  )
}

/**
 * How much is translated into the language, linking to what is missing.
 * @param {{ language: import('@/api/types').AdminLanguage, status?: import('@/api/types').TranslationStatus, pending: boolean }} props
 */
function TranslationProgress({ language, status, pending }) {
  if (!status) {
    return pending ? <span className="text-sm text-muted-foreground">…</span> : null
  }
  return (
    <Link
      to={`/languages/${encodeURIComponent(language.code)}`}
      className="group grid min-w-36 gap-1 rounded-md py-1 text-sm"
      aria-label={`${language.name}: ${status.percent}% translated. See what is missing`}
    >
      <span className="flex items-baseline justify-between gap-2">
        <span className="font-medium tabular-nums group-hover:underline">{status.percent}%</span>
        <span className="text-muted-foreground group-hover:underline">
          {status.complete ? 'Complete' : 'See missing'}
        </span>
      </span>
      <ProgressBar value={status.percent} label={`${language.name} translated`} />
    </Link>
  )
}

/**
 * @param {{ language: import('@/api/types').AdminLanguage, onEdit: () => void, onDelete: () => void }} props
 */
function LanguageActions({ language, onEdit, onDelete }) {
  const update = useUpdateLanguage()
  const makeDefault = useMakeDefaultLanguage()

  const run = async (promise, message) => {
    try {
      await promise
      toast.success(message)
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Actions for ${language.name}`}>
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>Edit</DropdownMenuItem>
        {!language.isDefault && (
          <DropdownMenuItem
            onSelect={() =>
              run(
                update.mutateAsync({ code: language.code, isActive: !language.isActive }),
                language.isActive ? `${language.name} deactivated` : `${language.name} activated`,
              )
            }
          >
            {language.isActive ? 'Deactivate' : 'Activate'}
          </DropdownMenuItem>
        )}
        {!language.isDefault && language.isActive && (
          <DropdownMenuItem
            onSelect={() =>
              run(makeDefault.mutateAsync(language.code), `${language.name} is now the default`)
            }
          >
            Make default
          </DropdownMenuItem>
        )}
        {!language.isDefault && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onDelete}>
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** `/languages`: platform languages. The default is what new users get. */
export function LanguagesPage() {
  const canManage = usePermission(Permissions.LANGUAGES_MANAGE)
  const { data, isPending, isError, error, refetch } = useAdminLanguages()
  const progress = useTranslationStatus()
  const statusOf = (code) => progress.data?.find((s) => s.language.code === code)
  const remove = useDeleteLanguage()
  const [editing, setEditing] = useState(
    /** @type {null | 'new' | import('@/api/types').AdminLanguage} */ (null),
  )
  const [deleting, setDeleting] = useState(
    /** @type {import('@/api/types').AdminLanguage | null} */ (null),
  )
  const columns = canManage ? COLUMNS : COLUMNS - 1

  const state = isError ? (
    <ErrorState error={error} onRetry={() => refetch()} title="Could not load languages" />
  ) : data?.length === 0 ? (
    <EmptyState title="No languages yet" />
  ) : null

  const onDelete = async () => {
    try {
      await remove.mutateAsync(deleting.code)
      toast.success(`${deleting.name} deleted`)
    } catch (err) {
      toastApiError(err)
      throw err
    }
  }

  return (
    <>
      <PageHeader
        title="Languages"
        description="Languages for course content, pages and user preferences. Open a language's progress to see what still needs translating."
        actions={
          canManage && (
            <Button onClick={() => setEditing('new')}>
              <Plus aria-hidden="true" /> Add language
            </Button>
          )
        }
      />

      <MobileList label="Languages" isPending={isPending} state={state}>
        {data?.map((language) => (
          <MobileListItem key={language.code} className="grid-cols-[1fr_auto] items-start">
            <div className="grid min-w-0 gap-1.5">
              <span className="font-medium">
                {language.name} <span className="text-muted-foreground">({language.code})</span>
              </span>
              <span className="text-sm text-muted-foreground">{language.nativeName}</span>
              <LanguageBadges language={language} />
              <TranslationProgress
                language={language}
                status={statusOf(language.code)}
                pending={progress.isPending}
              />
            </div>
            {canManage && (
              <LanguageActions
                language={language}
                onEdit={() => setEditing(language)}
                onDelete={() => setDeleting(language)}
              />
            )}
          </MobileListItem>
        ))}
      </MobileList>

      <div className="hidden rounded-lg border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Language</TableHead>
              <TableHead>Native name</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Translated</TableHead>
              {canManage && (
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isPending ? (
              <TableSkeletonRows columns={columns} />
            ) : state ? (
              <TableMessageRow columns={columns}>{state}</TableMessageRow>
            ) : (
              data.map((language) => (
                <TableRow key={language.code}>
                  <TableCell className="font-medium">{language.name}</TableCell>
                  <TableCell>{language.nativeName}</TableCell>
                  <TableCell className="font-mono">{language.code}</TableCell>
                  <TableCell>
                    <LanguageBadges language={language} />
                  </TableCell>
                  <TableCell>
                    <TranslationProgress
                      language={language}
                      status={statusOf(language.code)}
                      pending={progress.isPending}
                    />
                  </TableCell>
                  {canManage && (
                    <TableCell>
                      <LanguageActions
                        language={language}
                        onEdit={() => setEditing(language)}
                        onDelete={() => setDeleting(language)}
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? 'Add language' : 'Edit language'}</DialogTitle>
            <DialogDescription>
              Content in a language only reaches students once it is translated and published. After
              adding a language, its progress shows what to translate.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <LanguageForm
              key={editing === 'new' ? 'new' : editing.code}
              language={editing === 'new' ? undefined : editing}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name ?? 'language'}?`}
        description="Only languages that no content or user uses can be deleted. Otherwise, deactivate it instead."
        confirmLabel="Delete language"
        destructive
        pending={remove.isPending}
        onConfirm={onDelete}
      />
    </>
  )
}
