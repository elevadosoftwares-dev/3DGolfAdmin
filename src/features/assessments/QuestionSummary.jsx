import { CheckCircle2, Circle } from 'lucide-react'
import { QuestionTypeBadge } from '@/components/assessmentBadges'
import { plural } from '@/lib/content'

/**
 * A question with its options; correct options are ticked.
 * @param {{ question: Pick<import('@/api/types').Question, 'type' | 'prompt' | 'points' | 'options'>, number?: number, extra?: import('react').ReactNode }} props
 */
export function QuestionSummary({ question, number, extra }) {
  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {number !== undefined && <span className="text-sm font-medium">Q{number}</span>}
        <QuestionTypeBadge type={question.type} />
        <span className="text-xs text-muted-foreground">{plural(question.points, 'point')}</span>
        {extra}
      </div>
      <p className="whitespace-pre-wrap wrap-anywhere">{question.prompt}</p>
      {question.options.length > 0 && (
        <ul className="grid gap-1 text-sm" aria-label="Options">
          {question.options.map((o) => (
            <li
              key={o.id}
              className={
                o.isCorrect
                  ? 'flex items-start gap-2 text-success'
                  : 'flex items-start gap-2 text-muted-foreground'
              }
            >
              {o.isCorrect ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              )}
              <span className="wrap-anywhere">
                {o.label}
                {o.isCorrect && <span className="sr-only"> (correct)</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
