import { cn } from '@/lib/utils'

/**
 * A thin horizontal progress bar. Complete bars turn green.
 * @param {{ value: number, label: string, className?: string }} props value 0–100;
 *   label names what is measured (read by screen readers)
 */
export function ProgressBar({ value, label, className }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-muted', className)}
    >
      <div
        className={cn(
          'h-full rounded-full transition-[width]',
          pct === 100 ? 'bg-success' : 'bg-primary',
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}
