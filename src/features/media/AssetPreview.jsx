import { ExternalLink, FileText, Film, Image as ImageIcon, Subtitles } from 'lucide-react'

export const KIND_ICONS = {
  video: Film,
  document: FileText,
  caption: Subtitles,
  image: ImageIcon,
}

/**
 * Inline preview of a file: a player for videos, the image itself, or a link for PDFs and captions.
 * Links are signed and expire; the parent re-fetches to refresh them.
 * @param {{ asset: import('@/api/types').AssetRef, className?: string }} props
 */
export function AssetPreview({ asset, className }) {
  if (!asset.url) return null
  if (asset.kind === 'video') {
    return (
      <video
        controls
        preload="metadata"
        src={asset.url}
        className={className ?? 'aspect-video w-full rounded-md bg-black'}
      >
        <track kind="captions" />
      </video>
    )
  }
  if (asset.kind === 'image') {
    return (
      <img
        src={asset.url}
        alt={asset.title || asset.originalName}
        className={className ?? 'max-h-72 w-full rounded-md bg-muted object-contain'}
      />
    )
  }
  return (
    <a
      href={asset.url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
    >
      <ExternalLink className="size-4" aria-hidden="true" />
      Open {asset.kind === 'document' ? 'PDF' : 'file'}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  )
}

/**
 * Icon, name and kind of a file on one line.
 * @param {{ asset: import('@/api/types').AssetRef, detail?: import('react').ReactNode }} props
 */
export function AssetLabel({ asset, detail }) {
  const Icon = KIND_ICONS[asset.kind] ?? FileText
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="grid min-w-0">
        <span className="truncate font-medium" title={asset.title || asset.originalName}>
          {asset.title || asset.originalName}
        </span>
        {detail && <span className="truncate text-xs text-muted-foreground">{detail}</span>}
      </span>
    </span>
  )
}
