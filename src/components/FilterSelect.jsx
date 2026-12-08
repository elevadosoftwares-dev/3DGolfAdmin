import { cn } from '@/lib/utils'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

const ALL = '__all__'

/**
 * A labelled select for list filters. An empty value means "all".
 * @param {object} props
 * @param {string} props.id
 * @param {string} props.label
 * @param {string} props.value '' for all
 * @param {(value: string) => void} props.onChange
 * @param {{ value: string, label: string }[]} props.options
 * @param {string} [props.allLabel] label of the "all" option; omit to require a value
 * @param {string} [props.className] extra classes for the wrapper (e.g. grid column span)
 * @param {string} [props.triggerClassName] width of the select (default: full width, 11rem from sm)
 */
export function FilterSelect({
  id,
  label,
  value,
  onChange,
  options,
  allLabel,
  className,
  triggerClassName = 'w-full sm:w-44',
}) {
  const selectedLabel = value ? options.find((option) => option.value === value)?.label : allLabel
  return (
    <div className={cn('grid min-w-0 gap-1.5', className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Select
        value={value || (allLabel ? ALL : undefined)}
        onValueChange={(next) => onChange(next === ALL ? '' : next)}
      >
        {/* Long names end in "…" inside the box; the full name shows on hover. */}
        <SelectTrigger id={id} className={triggerClassName} title={selectedLabel}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {allLabel && <SelectItem value={ALL}>{allLabel}</SelectItem>}
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              <span className="truncate">{option.label}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
