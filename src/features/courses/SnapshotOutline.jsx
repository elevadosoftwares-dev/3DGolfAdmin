import { AlertCircle, AlertTriangle } from 'lucide-react'
import { LanguageCode } from '@/components/contentBadges'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { contentCount, LESSON_TYPES } from '@/lib/content'
import { AssetLabel, AssetPreview } from '@/features/media/AssetPreview'

/**
 * Errors (block publishing) and warnings (e.g. parts shown in the fallback language).
 * @param {{ errors?: import('@/api/types').SnapshotIssue[], warnings?: import('@/api/types').SnapshotIssue[] }} props
 */
export function IssueList({ errors = [], warnings = [] }) {
  if (errors.length === 0 && warnings.length === 0) return null
  return (
    <div className="grid gap-3">
      {errors.length > 0 && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertTitle>Fix before publishing</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4">
              {errors.map((e, i) => (
                <li key={`${e.code}-${i}`}>{e.message}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      {warnings.length > 0 && (
        <Alert>
          <AlertTriangle aria-hidden="true" className="text-warning" />
          <AlertTitle>Warnings</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4">
              {warnings.map((w, i) => (
                <li key={`${w.code}-${i}`}>{w.message}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}

/** Shows the language a part is in when it differs from the requested one. */
function ContentLanguage({ code, expected }) {
  if (!code || code === expected) return null
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      shown in <LanguageCode code={code} muted />
    </span>
  )
}

/**
 * What a student sees for one language: course text, then modules and lessons.
 * Used for previews, published versions and the live student view.
 * @param {{ snapshot: import('@/api/types').CourseSnapshot, language?: string, showMedia?: boolean }} props
 */
export function SnapshotOutline({ snapshot, language, showMedia = false }) {
  const lang = language ?? snapshot.languageCode
  return (
    <div className="grid gap-5">
      <div className="grid gap-1">
        <h3 className="text-lg font-semibold wrap-anywhere">{snapshot.title}</h3>
        <ContentLanguage code={snapshot.contentLanguage} expected={lang} />
        {snapshot.summary && <p className="text-sm text-muted-foreground">{snapshot.summary}</p>}
        {snapshot.stats && (
          <p className="text-xs text-muted-foreground">
            {contentCount(snapshot.stats.moduleCount, snapshot.stats.lessonCount)} ·{' '}
            {snapshot.stats.estimatedMinutes} min
          </p>
        )}
      </div>
      {snapshot.description && (
        <div className="rounded-md bg-muted/50 p-3 text-sm whitespace-pre-wrap">
          {snapshot.description}
        </div>
      )}
      <ol className="grid gap-4">
        {snapshot.modules.map((module, mi) => (
          <li key={module.id} className="rounded-lg border">
            <div className="flex flex-wrap items-center gap-2 border-b bg-muted/40 px-3 py-2">
              <span className="font-medium wrap-anywhere">
                {mi + 1}. {module.title}
              </span>
              <ContentLanguage code={module.contentLanguage} expected={lang} />
            </div>
            <ol className="divide-y">
              {module.lessons.map((lesson, li) => (
                <li key={lesson.id} className="grid gap-2 px-3 py-2.5 text-sm">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="min-w-0 wrap-anywhere">
                      {mi + 1}.{li + 1} {lesson.title}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {LESSON_TYPES[lesson.type]}
                      {lesson.estimatedMinutes ? ` · ${lesson.estimatedMinutes} min` : ''}
                    </span>
                    <ContentLanguage code={lesson.contentLanguage} expected={lang} />
                  </div>
                  {showMedia && lesson.video && <AssetPreview asset={lesson.video} />}
                  {showMedia && lesson.document && <AssetPreview asset={lesson.document} />}
                  {showMedia && lesson.type === 'text' && lesson.body && (
                    <div className="max-h-48 overflow-y-auto rounded bg-muted/50 p-2 whitespace-pre-wrap">
                      {lesson.body}
                    </div>
                  )}
                  {(lesson.resources?.length > 0 || lesson.captions?.length > 0) && (
                    <ul className="grid gap-1 pl-4 text-xs text-muted-foreground">
                      {lesson.resources?.map((r) => (
                        <li key={r.asset.id}>
                          <AssetLabel asset={r.asset} detail={`Resource: ${r.title}`} />
                        </li>
                      ))}
                      {lesson.captions?.map((c) => (
                        <li key={c.asset.id}>Captions ({c.languageCode.toUpperCase()})</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
    </div>
  )
}
