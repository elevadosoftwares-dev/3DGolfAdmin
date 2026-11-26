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
 */
export function FilterSelect({ id, label, value, onChange, options, allLabel, className }) {
  return (
    <div className={cn('grid min-w-0 gap-1.5', className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Select
        value={value || (allLabel ? ALL : undefined)}
        onValueChange={(next) => onChange(next === ALL ? '' : next)}
      >
        <SelectTrigger id={id} className="w-full sm:w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {allLabel && <SelectItem value={ALL}>{allLabel}</SelectItem>}
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
