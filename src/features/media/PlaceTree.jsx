import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import {
  childFolders,
  encodePlace,
  folderPath,
  languageLabel,
  SHARED,
  visibleLanguages,
} from '@/lib/mediaPlaces'
import { cn } from '@/lib/utils'
import { PlaceIcon } from './PlaceSelect'

/**
 * The library's languages, Shared and their folders as a navigation tree.
 * Branches on the way to the open place are expanded; others open with the arrow.
 * @param {object} props
 * @param {import('@/api/types').MediaTree} props.tree
 * @param {import('@/lib/mediaPlaces').MediaPlace} props.current
 * @param {(place: import('@/lib/mediaPlaces').MediaPlace) => void} props.onSelect
 */
export function PlaceTree({ tree, current, onSelect }) {
  // Explicit open/closed choices; anything not chosen follows the open place.
  const [toggled, setToggled] = useState(/** @type {Record<string, boolean>} */ ({}))
  const onPath = new Set([
    current.language,
    ...folderPath(tree.folders, current.folderId).map((f) =>
      encodePlace({ language: current.language, folderId: f.id }),
    ),
  ])
  const isOpen = (key) => toggled[key] ?? onPath.has(key)
  const toggle = (key) => setToggled((t) => ({ ...t, [key]: !isOpen(key) }))

  const renderNode = (place, label, count, depth) => {
    const key = encodePlace(place)
    const children = childFolders(tree.folders, place.language, place.folderId)
    const open = isOpen(key)
    const selected = key === encodePlace(current)
    return (
      <li key={key}>
        <div
          className={cn(
            'group flex items-center rounded-md text-sm',
            selected ? 'bg-accent font-medium text-accent-foreground' : 'hover:bg-accent/50',
          )}
          style={{ paddingLeft: depth * 12 }}
        >
          {children.length > 0 ? (
            <button
              type="button"
              onClick={() => toggle(key)}
              aria-expanded={open}
              aria-label={`${open ? 'Collapse' : 'Expand'} ${label}`}
              className="grid size-7 shrink-0 place-items-center rounded text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <ChevronRight
                className={cn('size-4 transition-transform', open && 'rotate-90')}
                aria-hidden="true"
              />
            </button>
          ) : (
            <span className="size-7 shrink-0" aria-hidden="true" />
          )}
          <button
            type="button"
            onClick={() => onSelect(place)}
            aria-current={selected ? 'page' : undefined}
            className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded py-1.5 pr-2 text-left focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <PlaceIcon place={place} className={selected ? 'text-primary' : undefined} />
            <span className="min-w-0 flex-1 truncate">{label}</span>
            <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
          </button>
        </div>
        {children.length > 0 && open && (
          <ul>
            {children.map((folder) =>
              renderNode(
                { language: place.language, folderId: folder.id },
                folder.name,
                folder.fileCount,
                depth + 1,
              ),
            )}
          </ul>
        )}
      </li>
    )
  }

  const languages = visibleLanguages(tree)
  return (
    <div className="grid gap-4">
      <div className="grid gap-1">
        <h2 className="px-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Languages
        </h2>
        <ul>
          {languages.map((l) =>
            renderNode(
              { language: l.code, folderId: null },
              l.isActive ? l.name : `${l.name} (inactive)`,
              l.fileCount,
              0,
            ),
          )}
        </ul>
      </div>
      <div className="grid gap-1">
        <h2 className="px-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          For every language
        </h2>
        <ul>
          {renderNode(
            { language: SHARED, folderId: null },
            languageLabel(tree, SHARED),
            tree.shared.fileCount,
            0,
          )}
        </ul>
      </div>
    </div>
  )
}
