import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronRight, KeyRound } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { ErrorState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { EMAIL_CATEGORY, PREFERENCE_LABEL } from '@/lib/notifications'
import { useEmailTemplates } from './hooks'
import { ReminderSettingsCard } from './ReminderSettingsCard'

/** @param {{ template: import('@/api/types').EmailTemplate }} props */
function TemplateRow({ template: t }) {
  return (
    <li>
      <Link
        to={`/emails/templates/${t.key}`}
        className="group grid grid-cols-[1fr_auto] items-center gap-3 rounded-lg border bg-card p-3 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:p-4"
      >
        <span className="grid min-w-0 gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium group-hover:underline">{t.name}</span>
            {!t.enabled && (
              <Badge variant="outline" className="border-transparent bg-warning-soft text-warning">
                Off
              </Badge>
            )}
            {t.customLanguages?.length ? (
              <Badge variant="outline" className="text-muted-foreground">
                Edited: {t.customLanguages.join(', ')}
              </Badge>
            ) : null}
            {t.sensitive && (
              <KeyRound
                className="size-3.5 text-muted-foreground"
                aria-label="Contains a one-time link"
              />
            )}
          </span>
          <span className="text-sm text-muted-foreground">{t.description}</span>
          <span className="text-xs text-muted-foreground">
            {t.preference
              ? `Students can turn it off (${PREFERENCE_LABEL[t.preference]})`
              : 'Always sent to students'}
            {!t.optional && ' · can’t be switched off'}
          </span>
        </span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  )
}

/** `/emails/templates`: every email the platform sends, grouped by type, plus reminder timing. */
export function EmailTemplatesPage() {
  const { data, isPending, isError, error, refetch } = useEmailTemplates()

  return (
    <>
      <Link
        to="/emails"
        className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Emails
      </Link>
      <PageHeader
        title="Email templates"
        description="The text of every email, in each language. Students get the text in their own language, or the English text if there is none."
      />
      <div className="mb-6">
        <ReminderSettingsCard />
      </div>

      {isPending ? (
        <div className="grid gap-3" aria-busy="true" aria-label="Loading templates">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} title="Could not load the templates" />
      ) : (
        <div className="grid gap-6">
          {Object.entries(EMAIL_CATEGORY).map(([category, label]) => {
            const items = data.data.filter((t) => t.category === category)
            if (!items.length) return null
            return (
              <section key={category} aria-labelledby={`cat-${category}`} className="grid gap-2">
                <h2 id={`cat-${category}`} className="text-lg font-semibold">
                  {label}
                </h2>
                <ul className="grid gap-2">
                  {items.map((t) => (
                    <TemplateRow key={t.key} template={t} />
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}
