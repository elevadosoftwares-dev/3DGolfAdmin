import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
} from 'lucide-react'
import { toApiError } from '@/api/errors'
import { ErrorState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LESSON_TYPES } from '@/lib/content'
import { useSaveLessonProgress, useStudentLesson } from './hooks'
import { shouldSavePosition } from './learn'
import { Markdown } from './Markdown'
import { BackLink, StudentShell } from './StudentShell'

/**
 * The lesson video. Starts where the student left off and saves the position every
 * 15 seconds of watching, on pause and at the end; the API completes it at 90% watched.
 * @param {{ lesson: object, onSave: (body: object) => void }} props
 */
function LessonVideo({ lesson, onSave }) {
  // Set from the media events (not a DOM ref, which React clears before the unmount save runs).
  const video = useRef(/** @type {HTMLVideoElement | null} */ (null))
  const lastSaved = useRef(/** @type {number | null} */ (null))
  const saveRef = useRef(onSave)
  useEffect(() => {
    saveRef.current = onSave
  })
  const resumeAt = lesson.progress.positionSeconds

  // Uses refs only, so the same function can run when leaving the page.
  const save = useCallback((force = false) => {
    const v = video.current
    if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return
    const position = Math.floor(v.currentTime)
    if (!force && !shouldSavePosition(v.currentTime, lastSaved.current, v.duration)) return
    if (position === lastSaved.current) return
    lastSaved.current = position
    saveRef.current({ positionSeconds: position, durationSeconds: Math.round(v.duration) })
  }, [])
  // Leaving the page (or the lesson) keeps the latest position.
  useEffect(() => () => save(true), [save])

  return (
    <video
      controls
      playsInline
      preload="metadata"
      crossOrigin={lesson.captions.length ? 'anonymous' : undefined}
      className="aspect-video w-full rounded-lg bg-black"
      onLoadedMetadata={(e) => {
        const v = e.currentTarget
        video.current = v
        if (resumeAt > 0 && resumeAt < v.duration - 5) v.currentTime = resumeAt
        lastSaved.current = resumeAt || null
      }}
      onTimeUpdate={() => save()}
      onPause={() => save(true)}
      onEnded={() => save(true)}
    >
      <source src={lesson.video.url} type={lesson.video.mimeType} />
      {lesson.captions.map((c) => (
        <track
          key={c.languageCode}
          kind="captions"
          src={c.asset.url}
          srcLang={c.languageCode}
          label={c.languageCode.toUpperCase()}
        />
      ))}
      Your browser can’t play this video.{' '}
      <a href={lesson.video.url} target="_blank" rel="noopener noreferrer">
        Open it in a new tab
      </a>
      .
    </video>
  )
}

/** `/student/courses/:courseId/lessons/:lessonId`: study one lesson. */
export function StudentLessonPage() {
  const { courseId, lessonId } = useParams()
  const query = useStudentLesson(courseId, lessonId)
  const save = useSaveLessonProgress(courseId)
  const currentLesson = useRef(lessonId)
  useEffect(() => {
    currentLesson.current = lessonId
  }, [lessonId])
  // The status after the last save (the lesson query isn't re-read, to keep the video playing).
  const [saved, setSaved] = useState(/** @type {object | null} */ (null))
  const coursePath = `/student/courses/${courseId}`

  // Reset when moving to another lesson.
  const [shownLesson, setShownLesson] = useState(lessonId)
  if (shownLesson !== lessonId) {
    setShownLesson(lessonId)
    setSaved(null)
  }

  useEffect(() => {
    if (query.data) document.title = `${query.data.lesson.title} · 3D Golf`
  }, [query.data])

  if (query.isPending) {
    return (
      <StudentShell>
        <div className="grid gap-4" aria-busy="true" aria-label="Loading lesson">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="aspect-video w-full" />
        </div>
      </StudentShell>
    )
  }
  if (query.isError) {
    const forbidden = toApiError(query.error).status === 403
    return (
      <StudentShell errors={[query.error]}>
        <BackLink to={forbidden ? '/student/courses' : coursePath}>
          {forbidden ? 'My courses' : 'Course'}
        </BackLink>
        <ErrorState
          error={query.error}
          title={forbidden ? 'You can’t open this lesson' : 'Could not load the lesson'}
          onRetry={forbidden ? undefined : () => query.refetch()}
        />
      </StudentShell>
    )
  }

  const { lesson, module, previous, next } = query.data
  const progress = saved?.lesson.progress ?? lesson.progress
  const completed = progress.status === 'completed'
  const manualComplete = lesson.type !== 'video' || !lesson.video

  const send = (body, { announce = false } = {}) =>
    save.mutate(
      { lessonId: lesson.id, ...body },
      {
        onSuccess: (result) => {
          // A save sent while leaving a lesson must not change the next lesson's status.
          if (result.lesson.id !== currentLesson.current) return
          setSaved(result)
          const justCompleted =
            result.lesson.progress.status === 'completed' && progress.status !== 'completed'
          if (result.certificateIssued) {
            toast.success('You’ve earned a certificate! Find it on the course page.')
          } else if (result.courseCompletedAt && justCompleted) {
            toast.success('You’ve finished every lesson in this course!')
          } else if (justCompleted && (announce || lesson.type === 'video')) {
            toast.success('Lesson complete')
          }
        },
        onError: (error) => {
          if (announce) toast.error(toApiError(error).message)
        },
      },
    )

  return (
    <StudentShell>
      <BackLink to={coursePath}>Course outline</BackLink>
      <header className="grid gap-1">
        <p className="text-sm text-muted-foreground wrap-anywhere">
          {module.title} · {LESSON_TYPES[lesson.type] ?? lesson.type}
          {lesson.estimatedMinutes ? ` · ${lesson.estimatedMinutes} min` : ''}
        </p>
        <h1 className="text-2xl font-semibold wrap-anywhere">{lesson.title}</h1>
        <p
          className={
            completed
              ? 'flex items-center gap-1 text-sm text-success'
              : 'text-sm text-muted-foreground'
          }
          role="status"
        >
          {completed ? (
            <>
              <CheckCircle2 className="size-4" aria-hidden="true" /> Completed
            </>
          ) : lesson.type === 'video' && lesson.video ? (
            'Watch at least 90% of the video to complete this lesson.'
          ) : (
            'Mark the lesson as complete when you’ve finished it.'
          )}
        </p>
      </header>

      <Markdown className="text-muted-foreground">{lesson.summary}</Markdown>

      {lesson.type === 'video' &&
        (lesson.video ? (
          <LessonVideo key={lesson.id} lesson={lesson} onSave={(body) => send(body)} />
        ) : (
          <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
            The video for this lesson isn’t available yet.
          </p>
        ))}

      {lesson.type === 'document' &&
        (lesson.document ? (
          <div className="grid gap-3">
            <object
              data={lesson.document.url}
              type="application/pdf"
              aria-label={lesson.document.title || lesson.title}
              className="hidden h-[75vh] w-full rounded-lg border bg-card md:block"
            >
              <p className="p-4 text-sm">Your browser can’t show the PDF here.</p>
            </object>
            <Button asChild variant="outline" className="w-full sm:w-fit">
              <a href={lesson.document.url} target="_blank" rel="noopener noreferrer">
                <FileText aria-hidden="true" /> Open the PDF
                <ExternalLink aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </Button>
          </div>
        ) : (
          <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
            The document for this lesson isn’t available yet.
          </p>
        ))}

      {lesson.body && (
        <article className="rounded-xl border bg-card p-4 sm:p-6">
          <Markdown>{lesson.body}</Markdown>
        </article>
      )}

      {lesson.resources.length > 0 && (
        <section className="grid gap-2" aria-labelledby="resources">
          <h2 id="resources" className="text-base font-semibold">
            Resources
          </h2>
          <ul className="grid gap-2">
            {lesson.resources.map((r) => (
              <li key={r.id}>
                <a
                  href={r.asset.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm hover:bg-accent/50"
                >
                  <Download className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0 flex-1 wrap-anywhere">{r.title}</span>
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {manualComplete && !completed && (
        <Button
          className="w-full sm:w-fit"
          disabled={save.isPending}
          onClick={() => send({ completed: true }, { announce: true })}
        >
          {save.isPending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <CheckCircle2 aria-hidden="true" />
          )}
          Mark as complete
        </Button>
      )}

      <nav aria-label="Lessons" className="grid gap-2 border-t pt-4 sm:grid-cols-2">
        {previous ? (
          <Button asChild variant="outline" className="h-auto min-h-11 justify-start py-2">
            <Link to={`${coursePath}/lessons/${previous.id}`}>
              <ArrowLeft aria-hidden="true" />
              <span className="grid min-w-0 text-left">
                <span className="text-xs text-muted-foreground">Previous</span>
                <span className="truncate">{previous.title}</span>
              </span>
            </Link>
          </Button>
        ) : (
          <span className="hidden sm:block" />
        )}
        {next ? (
          <Button
            asChild
            variant={completed ? 'default' : 'outline'}
            className="h-auto min-h-11 justify-end py-2 sm:col-start-2"
          >
            <Link to={`${coursePath}/lessons/${next.id}`}>
              <span className="grid min-w-0 text-right">
                <span
                  className={completed ? 'text-xs opacity-80' : 'text-xs text-muted-foreground'}
                >
                  Next
                </span>
                <span className="truncate">{next.title}</span>
              </span>
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        ) : (
          <Button
            asChild
            variant={completed ? 'default' : 'outline'}
            className="min-h-11 sm:col-start-2"
          >
            <Link to={coursePath}>Back to the course outline</Link>
          </Button>
        )}
      </nav>
    </StudentShell>
  )
}
