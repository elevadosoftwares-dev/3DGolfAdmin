import { useMemo, useState } from 'react'
import { Check, ChevronsUpDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { listTimeZones, timeZoneLabel } from '@/lib/dates'
import { cn } from '@/lib/utils'

/**
 * Searchable list of IANA time zones (from `Intl.supportedValuesOf('timeZone')`).
 * Use inside <FormField>, which supplies `id` and the ARIA attributes.
 * @param {object} props
 * @param {string} props.value
 * @param {(value: string) => void} props.onChange
 * @param {boolean} [props.disabled]
 */
export function TimeZonePicker({ value, onChange, disabled, ...aria }) {
  const [open, setOpen] = useState(false)
  const zones = useMemo(() => {
    const list = listTimeZones()
    // Keep a saved zone selectable even if this browser doesn't list it.
    return value && !list.includes(value) ? [value, ...list] : list
  }, [value])
  const labels = useMemo(() => new Map(zones.map((z) => [z, timeZoneLabel(z)])), [zones])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="w-full justify-between font-normal"
          {...aria}
        >
          <span className="truncate">{value ? labels.get(value) : 'Choose a time zone'}</span>
          <ChevronsUpDown className="opacity-50" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-72 p-0" align="start">
        <Command>
          <CommandInput placeholder="Search time zones…" aria-label="Search time zones" />
          <CommandList>
            <CommandEmpty>No time zone found.</CommandEmpty>
            {zones.map((zone) => (
              <CommandItem
                key={zone}
                value={labels.get(zone)}
                onSelect={() => {
                  onChange(zone)
                  setOpen(false)
                }}
              >
                <Check
                  className={cn('size-4', zone === value ? 'opacity-100' : 'opacity-0')}
                  aria-hidden="true"
                />
                {labels.get(zone)}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
