import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const COURSE_STATUS = {
  draft: { label: 'Draft', className: 'border-transparent bg-muted text-muted-foreground' },
  published: { label: 'Published', className: 'border-transparent bg-success-soft text-success' },
  archived: { label: 'Archived', className: 'border-transparent bg-warning-soft text-warning' },
}

/** @param {{ status: import('@/api/types').CourseStatus }} props */
export function CourseStatusBadge({ status }) {
  const style = COURSE_STATUS[status]
  return (
    <Badge variant="outline" className={cn(style?.className)}>
      {style?.label ?? status}
    </Badge>
  )
}

/**
 * Publication state of one language (course or page).
 * @param {{ published: boolean, changed?: boolean, label?: string }} props
 */
export function PublishStateBadge({ published, changed, label }) {
  if (!published) {
    return (
      <Badge variant="outline" className="border-transparent bg-muted text-muted-foreground">
        {label ? `${label} · ` : ''}Not published
      </Badge>
    )
  }
  return (
    <Badge
      variant="outline"
      className={cn(
        'border-transparent',
        changed ? 'bg-warning-soft text-warning' : 'bg-success-soft text-success',
      )}
      title={changed ? 'The draft has changes that are not published yet' : undefined}
    >
      {label ? `${label} · ` : ''}
      {changed ? 'Unpublished changes' : 'Live'}
    </Badge>
  )
}

/** Small uppercase language code, e.g. "EN". @param {{ code: string, muted?: boolean }} props */
export function LanguageCode({ code, muted }) {
  return (
    <Badge variant={muted ? 'outline' : 'secondary'} className="font-mono uppercase">
      {code}
    </Badge>
  )
}
