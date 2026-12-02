import { Folder, Globe, Share2 } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { placeOptions, SHARED } from '@/lib/mediaPlaces'
import { cn } from '@/lib/utils'

/** Icon of a place: a globe for a language, a share icon for Shared, a folder inside. */
export function PlaceIcon({ place, className }) {
  const Icon = place.folderId ? Folder : place.language === SHARED ? Share2 : Globe
  return (
    <Icon className={cn('size-4 shrink-0 text-muted-foreground', className)} aria-hidden="true" />
  )
}

/**
 * Choose a place in the library (a language, Shared, or a folder inside them).
 * Controlled by the encoded place (`es`, `es/<folderId>`, `shared`).
 * @param {object} props
 * @param {string} props.id
 * @param {import('@/api/types').MediaTree | undefined} props.tree
 * @param {string} props.value
 * @param {(value: string) => void} props.onChange
 * @param {string[]} [props.languages] only these languages (codes, or `shared`)
 * @param {boolean} [props.disabled]
 * @param {string} [props.className]
 */
export function PlaceSelect({
  id,
  tree,
  value,
  onChange,
  languages,
  disabled,
  className,
  ...aria
}) {
  const options = placeOptions(tree, { languages })
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled || !tree}>
      <SelectTrigger id={id} className={cn('w-full', className)} {...aria}>
        <SelectValue placeholder={tree ? 'Choose a folder' : 'Loading folders…'} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} textValue={option.label}>
            <span
              className="flex min-w-0 items-center gap-2"
              style={{ paddingLeft: option.depth * 14 }}
            >
              <PlaceIcon place={option.place} />
              <span className="truncate">{option.label.split(' › ').pop()}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
