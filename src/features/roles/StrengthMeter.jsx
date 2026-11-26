import { cn } from '@/lib/utils'

const SEGMENTS = 4

/**
 * Small four-segment bar showing how much access a level gives, with its name beside it
 * (so the meaning never depends on colour alone).
 * @param {{ value: number, label?: string, className?: string, showLabel?: boolean }} props value 0–1
 */
export function StrengthMeter({ value, label, className, showLabel = true }) {
  const filled = value <= 0 ? 0 : Math.max(1, Math.round(value * SEGMENTS))
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <span className="flex gap-0.5" aria-hidden="true">
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-1.5 w-4 rounded-full',
              i < filled ? (value >= 1 ? 'bg-primary' : 'bg-primary/70') : 'bg-muted-foreground/20',
            )}
          />
        ))}
      </span>
      {showLabel && label && <span className="text-xs text-muted-foreground">{label}</span>}
      {!showLabel && label && <span className="sr-only">{label}</span>}
    </span>
  )
}
