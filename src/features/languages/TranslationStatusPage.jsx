import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ChevronRight } from 'lucide-react'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { PageHeader } from '@/components/PageHeader'
import { ProgressBar } from '@/components/ProgressBar'
import { ErrorState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorCodes, toApiError } from '@/api/errors'
import { useLanguageTranslationStatus } from './hooks'

/** @param {{ area: import('@/api/types').TranslationArea }} props */
function AreaCard({ area }) {
  const complete = area.done === area.total
  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <CardTitle className="text-base">{area.label}</CardTitle>
          <span className="text-sm text-muted-foreground tabular-nums">
            {area.total === 0 ? 'Nothing to translate' : `${area.done} of ${area.total}`}
          </span>
        </div>
        <ProgressBar value={area.percent} label={`${area.label}: ${area.percent}% translated`} />
        {area.hint && !complete && <p className="text-sm text-muted-foreground">{area.hint}</p>}
        {area.builtIn && area.total > 0 && (
          <p className="text-sm text-muted-foreground">
            Written in this language, so there is nothing to translate.
          </p>
        )}
      </CardHeader>
      {!complete && (
        <CardContent className="px-4">
          {area.link ? (
            <Button asChild variant="outline" size="sm">
              <Link to={area.link}>
                Translate {area.missingCount} missing <ChevronRight aria-hidden="true" />
              </Link>
            </Button>
          ) : (
            <>
              <p className="mb-2 text-sm font-medium">Still to translate</p>
              <ul className="grid gap-1">
                {area.missing.map((item) => (
                  <li key={`${item.id}-${item.label}`}>
                    <Link
                      to={item.link}
                      className="touch-target flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
                    >
                      <span className="min-w-0 wrap-anywhere">{item.label}</span>
                      <ChevronRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
              {area.missingCount > area.missing.length && (
                <p className="mt-2 text-sm text-muted-foreground">
                  and {area.missingCount - area.missing.length} more
                </p>
              )}
            </>
          )}
        </CardContent>
      )}
    </Card>
  )
}

/**
 * `/languages/:code`: how much is translated into a language, area by area, with links to
 * everything still missing. Videos and PDFs only count when a lesson needs them.
 */
export function TranslationStatusPage() {
  const { code } = useParams()
  const { data, isPending, isError, error, refetch } = useLanguageTranslationStatus(code)

  const back = (
    <Link
      to="/languages"
      className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft aria-hidden="true" className="size-4" /> Languages
    </Link>
  )

  if (isError) {
    if (toApiError(error).code === ErrorCodes.NOT_FOUND) return <NotFoundPage />
    return (
      <>
        {back}
        <ErrorState error={error} onRetry={() => refetch()} title="Could not load the progress" />
      </>
    )
  }

  if (isPending) {
    return (
      <>
        {back}
        <Skeleton className="mb-6 h-12 w-72" />
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </>
    )
  }

  const { language, areas } = data
  const open = areas.filter((a) => a.done < a.total)
  const done = areas.filter((a) => a.done === a.total)

  return (
    <>
      {back}
      <PageHeader
        title={`${language.name} translation`}
        description="What students see in this language. Anything not translated is shown in the default language."
      />

      <Card className="mb-6 gap-3 py-4">
        <CardContent className="grid gap-3 px-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-2xl font-semibold tabular-nums">{data.percent}%</span>
            <span className="text-muted-foreground">translated</span>
            {language.isDefault && <Badge>Default</Badge>}
            {!language.isActive && (
              <Badge
                variant="outline"
                className="border-transparent bg-muted text-muted-foreground"
              >
                Inactive – students can’t choose it yet
              </Badge>
            )}
          </div>
          <ProgressBar
            value={data.percent}
            label={`${language.name}: ${data.percent}% translated`}
          />
          <p className="text-sm text-muted-foreground">
            {data.complete
              ? 'Everything is translated.'
              : `${open.length} of ${areas.length} areas still need work. Each area counts the same.`}
          </p>
        </CardContent>
      </Card>

      {open.length > 0 && (
        <div className="mb-6 grid items-start gap-4 lg:grid-cols-2">
          {open.map((area) => (
            <AreaCard key={area.key} area={area} />
          ))}
        </div>
      )}

      {done.length > 0 && (
        <section aria-labelledby="done-heading">
          <h2 id="done-heading" className="mb-3 text-base font-semibold">
            Done
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {done.map((area) => (
              <li key={area.key} className="flex items-center gap-2 rounded-md border px-3 py-2">
                <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-success" />
                <span className="min-w-0 flex-1 text-sm">{area.label}</span>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {area.total === 0 ? '–' : area.total}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
