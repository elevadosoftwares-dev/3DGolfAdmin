import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

/**
 * Pick the language being edited. Languages with content are marked, so editors can see
 * which ones still need translating.
 * @param {object} props
 * @param {string} props.id
 * @param {string} [props.label]
 * @param {string} props.value
 * @param {(code: string) => void} props.onChange
 * @param {import('@/api/types').AdminLanguage[]} props.languages
 * @param {string[]} [props.translated] codes that already have content
 * @param {string} [props.fallback] the course's fallback language
 * @param {string} [props.className]
 * @param {boolean} [props.hideLabel]
 */
export function LanguageSelect({
  id,
  label = 'Language',
  value,
  onChange,
  languages,
  translated,
  fallback,
  className,
  hideLabel,
}) {
  // Keep inactive languages that already have content (they can still be edited).
  const options = languages.filter((l) => l.isActive || translated?.includes(l.code))
  if (value && !options.some((l) => l.code === value)) {
    options.push({ code: value, name: value.toUpperCase(), isActive: false })
  }

  return (
    <div className={cn('grid min-w-0 gap-1.5', className)}>
      <Label htmlFor={id} className={cn('text-xs text-muted-foreground', hideLabel && 'sr-only')}>
        {label}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full sm:w-56">
          <SelectValue placeholder="Choose a language" />
        </SelectTrigger>
        <SelectContent>
          {options.map((l) => {
            const notes = [
              l.code === fallback && 'fallback',
              translated && !translated.includes(l.code) && 'not translated',
              !l.isActive && 'inactive',
            ].filter(Boolean)
            return (
              <SelectItem key={l.code} value={l.code}>
                {l.name} ({l.code})
                {notes.length > 0 && (
                  <span className="text-muted-foreground"> · {notes.join(', ')}</span>
                )}
              </SelectItem>
            )
          })}
        </SelectContent>
      </Select>
    </div>
  )
}
