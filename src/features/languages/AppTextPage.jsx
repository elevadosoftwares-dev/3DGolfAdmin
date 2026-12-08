import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, Copy } from 'lucide-react'
import { usePermission } from '@/auth/usePermission'
import { FilterSelect } from '@/components/FilterSelect'
import { LanguageSelect } from '@/components/LanguageSelect'
import { PageHeader } from '@/components/PageHeader'
import { ProgressBar } from '@/components/ProgressBar'
import { SearchInput } from '@/components/SearchInput'
import { EmptyState, ErrorState } from '@/components/states'
import { SubmitButton } from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { toApiError } from '@/api/errors'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { useAdminLanguages, useAppTexts, useSaveAppTexts } from './hooks'

const PAGE_SIZE = 50
const SOURCE = 'en'

const SHOW_OPTIONS = [
  { value: 'missing', label: 'Not translated' },
  { value: 'translated', label: 'Translated' },
]

const AREA_LABELS = {
  general: 'General',
  account: 'Account',
  auth: 'Sign in and register',
  certificates: 'Certificates',
  dashboard: 'Dashboard',
  errors: 'Error pages',
  help: 'Help',
  store: 'Store and checkout',
  student: 'Learning',
}
const areaLabel = (area) => AREA_LABELS[area] ?? area

/** `{name}` placeholders of a text, sorted, to check a translation keeps them all. */
const placeholdersOf = (text) => (text.match(/\{\w+\}/g) ?? []).sort()
const samePlaceholders = (a, b) => placeholdersOf(a).join() === placeholdersOf(b).join()

/**
 * @param {{
 *   item: import('@/api/types').AppTextItem,
 *   value: string,
 *   dirty: boolean,
 *   error?: string,
 *   canManage: boolean,
 *   onChange: (value: string) => void,
 * }} props
 */
function TextRow({ item, value, dirty, error, canManage, onChange }) {
  const id = `text-${btoa(encodeURIComponent(item.key)).slice(0, 40)}`
  const placeholders = placeholdersOf(item.key)
  const problem =
    error ??
    (value.trim() && !samePlaceholders(item.key, value)
      ? `Keep ${placeholders.length ? placeholders.join(' ') : 'no placeholders'} exactly as written`
      : undefined)
  return (
    <li className="grid gap-2 border-b py-3 last:border-b-0 md:grid-cols-2 md:gap-4">
      <div className="grid min-w-0 content-start gap-1">
        <label htmlFor={id} className="text-sm wrap-anywhere whitespace-pre-wrap">
          {item.key}
        </label>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline" className="font-normal text-muted-foreground">
            {areaLabel(item.area)}
          </Badge>
          {dirty && (
            <Badge variant="outline" className="border-transparent bg-warning-soft text-warning">
              Unsaved
            </Badge>
          )}
        </div>
      </div>
      <div className="grid min-w-0 gap-1">
        <div className="flex items-start gap-1">
          <Textarea
            id={id}
            value={value}
            readOnly={!canManage}
            rows={1}
            className="min-h-9"
            aria-invalid={Boolean(problem)}
            aria-describedby={problem ? `${id}-error` : undefined}
            placeholder="Not translated – shown in English"
            onChange={(e) => onChange(e.target.value)}
          />
          {canManage && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Copy the English text (for names that stay the same)"
              aria-label={`Copy the English text: ${item.key}`}
              onClick={() => onChange(item.key)}
            >
              <Copy aria-hidden="true" />
            </Button>
          )}
        </div>
        {problem && (
          <p id={`${id}-error`} className="text-sm font-medium text-destructive">
            {problem}
          </p>
        )}
      </div>
    </li>
  )
}

/**
 * `/app-text`: translate the student app's own text (menus, buttons, messages) into each
 * language. Filters live in the URL (`?language=&show=&area=&q=`).
 */
export function AppTextPage() {
  const canManage = usePermission(Permissions.LANGUAGES_MANAGE)
  const [searchParams, setSearchParams] = useSearchParams()
  const languagesQuery = useAdminLanguages()
  const targets = (languagesQuery.data ?? []).filter((l) => l.code !== SOURCE)
  const language = searchParams.get('language') || targets[0]?.code || ''
  const show = searchParams.get('show') ?? ''
  const area = searchParams.get('area') ?? ''
  const search = searchParams.get('q') ?? ''

  const { data, isPending, isError, error, refetch } = useAppTexts(language)
  const save = useSaveAppTexts()
  /** Edits not saved yet, by English text. */
  const [drafts, setDrafts] = useState(/** @type {Record<string, string>} */ ({}))
  /** Errors from the last save, by English text. */
  const [serverErrors, setServerErrors] = useState(/** @type {Record<string, string>} */ ({}))
  const [limit, setLimit] = useState(PAGE_SIZE)
  const dirtyCount = Object.keys(drafts).length

  const setParam = (key, value) => {
    setLimit(PAGE_SIZE)
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )
  }

  const items = useMemo(() => {
    if (!data) return []
    const needle = search.trim().toLowerCase()
    return data.items.filter(
      (i) =>
        (!show || (show === 'missing' ? i.value === null : i.value !== null)) &&
        (!area || i.area === area) &&
        (!needle ||
          i.key.toLowerCase().includes(needle) ||
          i.value?.toLowerCase().includes(needle)),
    )
  }, [data, show, area, search])

  const areas = useMemo(
    () =>
      [...new Set((data?.items ?? []).map((i) => i.area))]
        .map((value) => ({ value, label: areaLabel(value) }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [data],
  )

  const invalid = data
    ? Object.entries(drafts).filter(([key, value]) => value.trim() && !samePlaceholders(key, value))
    : []

  const onSave = async () => {
    try {
      const result = await save.mutateAsync({ language, texts: drafts })
      setDrafts({})
      setServerErrors({})
      toast.success(
        `Saved. ${result.done} of ${result.total} texts are translated into ${languageName}.`,
      )
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.details.length) {
        setServerErrors(Object.fromEntries(apiError.details.map((d) => [d.field, d.message])))
      }
      toastApiError(err)
    }
  }

  const languageName = targets.find((l) => l.code === language)?.name ?? language

  if (languagesQuery.isSuccess && targets.length === 0) {
    return (
      <>
        <PageHeader title="App text" />
        <EmptyState
          title="No languages to translate into"
          description="Add a language under Languages first."
        />
      </>
    )
  }

  const translated = data?.translated ?? 0
  const total = data?.total ?? 0
  const percent = total ? Math.floor((translated / total) * 100) : 0

  return (
    <>
      <Link
        to={language ? `/languages/${encodeURIComponent(language)}` : '/languages'}
        className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" className="size-4" /> Translation progress
      </Link>
      <PageHeader
        title="App text"
        description="The student app's menus, buttons and messages. Anything not translated is shown in English. Keep {placeholders} exactly as written: the app fills them in."
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end">
        <LanguageSelect
          id="app-text-language"
          value={language}
          languages={targets}
          // Inactive languages can be translated before students can choose them.
          translated={targets.map((l) => l.code)}
          onChange={(code) => {
            if (dirtyCount) {
              toast.error('Save or discard your changes first')
              return
            }
            setParam('language', code)
          }}
        />
        <FilterSelect
          id="app-text-show"
          label="Show"
          value={show}
          onChange={(v) => setParam('show', v)}
          options={SHOW_OPTIONS}
          allLabel="All texts"
        />
        <FilterSelect
          id="app-text-area"
          label="Area"
          value={area}
          onChange={(v) => setParam('area', v)}
          options={areas}
          allLabel="All areas"
        />
        <div className="grid min-w-0 gap-1.5 sm:col-span-2 lg:w-72">
          <span className="text-xs text-muted-foreground" aria-hidden="true">
            Search
          </span>
          <SearchInput
            value={search}
            onCommit={(v) => setParam('q', v)}
            label="Search texts"
            placeholder="English or translation"
          />
        </div>
      </div>
      {dirtyCount > 0 && (
        <p className="mb-3 text-sm text-muted-foreground">
          Save or discard your changes to switch language.
        </p>
      )}

      {data && (
        <div className="mb-4 grid gap-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span>
              <span className="font-medium tabular-nums">
                {translated} of {total}
              </span>{' '}
              texts translated into {languageName}
            </span>
            <span className="text-muted-foreground tabular-nums">{percent}%</span>
          </div>
          <ProgressBar value={percent} label={`App text: ${percent}% translated`} />
        </div>
      )}

      {isError ? (
        <ErrorState error={error} onRetry={() => refetch()} title="Could not load the texts" />
      ) : isPending || !language ? (
        <div className="grid gap-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={
            show === 'missing' && !search && !area ? 'Everything is translated' : 'No texts found'
          }
          description={
            show === 'missing' && !search && !area
              ? `Every app text has a ${languageName} translation.`
              : 'Try another filter or search.'
          }
        />
      ) : (
        <>
          <p className="mb-1 text-sm text-muted-foreground">
            {items.length} {items.length === 1 ? 'text' : 'texts'}
          </p>
          <ul className="rounded-lg border px-4">
            {items.slice(0, limit).map((item) => (
              <TextRow
                key={item.key}
                item={item}
                value={drafts[item.key] ?? item.value ?? ''}
                dirty={item.key in drafts}
                error={serverErrors[item.key]}
                canManage={canManage}
                onChange={(value) => {
                  setServerErrors(({ [item.key]: _, ...rest }) => rest)
                  setDrafts(({ [item.key]: _, ...rest }) =>
                    value === (item.value ?? '') ? rest : { ...rest, [item.key]: value },
                  )
                }}
              />
            ))}
          </ul>
          {items.length > limit && (
            <div className="mt-3 flex justify-center">
              <Button variant="outline" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
                Show more ({items.length - limit} left)
              </Button>
            </div>
          )}
        </>
      )}

      {canManage && dirtyCount > 0 && (
        <div className="sticky bottom-0 z-10 -mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-lg sm:border">
          <span className="text-sm">
            {dirtyCount} unsaved {dirtyCount === 1 ? 'change' : 'changes'}
            {invalid.length > 0 && (
              <span className="text-destructive">
                {' '}
                · {invalid.length} with placeholder problems
              </span>
            )}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={save.isPending}
              onClick={() => {
                setDrafts({})
                setServerErrors({})
              }}
            >
              Discard
            </Button>
            <SubmitButton
              type="button"
              pending={save.isPending}
              disabled={invalid.length > 0}
              onClick={onSave}
            >
              Save changes
            </SubmitButton>
          </div>
        </div>
      )}
    </>
  )
}
