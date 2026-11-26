import { useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { useDebouncedCallback } from '@/hooks/useDebouncedCallback'

/**
 * Debounced search box bound to an external (URL) value.
 * Typing commits after `delay` ms; external changes (back button) update the box.
 * @param {object} props
 * @param {string} props.value committed value (from the URL)
 * @param {(value: string) => void} props.onCommit
 * @param {string} props.label accessible label
 * @param {string} [props.placeholder]
 * @param {number} [props.delay]
 * @param {number} [props.maxLength]
 */
export function SearchInput({ value, onCommit, label, placeholder, delay = 350, maxLength = 100 }) {
  const [input, setInput] = useState(value)
  const [lastCommitted, setLastCommitted] = useState(value)

  // The URL changed without us committing it (back button, link): show the new value.
  if (value !== lastCommitted) {
    setLastCommitted(value)
    setInput(value)
  }

  const commit = useDebouncedCallback((next) => {
    const trimmed = next.trim()
    setLastCommitted(trimmed)
    onCommit(trimmed)
  }, delay)

  return (
    <div className="relative w-full sm:max-w-xs">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={input}
        maxLength={maxLength}
        className="pl-9"
        onChange={(event) => {
          setInput(event.target.value)
          commit(event.target.value)
        }}
      />
    </div>
  )
}
