import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { formatBytes, MEDIA_KINDS } from '@/lib/content'
import { AssetLabel, AssetPreview } from './AssetPreview'
import { MediaPicker } from './MediaPicker'

/**
 * A form control holding one file from the media library: shows the file, with
 * Choose / Change / Remove buttons. Controlled: `value` is an asset reference or null.
 * @param {object} props
 * @param {string} props.id
 * @param {import('@/api/types').MediaKind} props.kind
 * @param {import('@/api/types').AssetRef | null} props.value
 * @param {(asset: import('@/api/types').AssetRef | null) => void} props.onChange
 * @param {boolean} [props.disabled]
 * @param {boolean} [props.preview] show a player/image under the name
 * @param {boolean} [props.removable] default true
 * @param {string} [props.language] only offer files usable in this language (it, or Shared)
 */
export function AssetField({
  id,
  kind,
  value,
  onChange,
  disabled,
  preview = false,
  removable = true,
  language,
  ...aria
}) {
  const [open, setOpen] = useState(false)
  const label = MEDIA_KINDS[kind].label.toLowerCase()

  return (
    <div className="grid gap-2" id={id} {...aria}>
      {value ? (
        <div className="grid gap-3 rounded-md border p-3">
          <AssetLabel
            asset={value}
            detail={`${value.originalName} · ${formatBytes(value.sizeBytes)}`}
          />
          {preview && <AssetPreview asset={value} />}
        </div>
      ) : (
        <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
          No {label} chosen.
        </p>
      )}
      {!disabled && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
            {value ? `Change ${label}` : `Choose ${label}`}
          </Button>
          {value && removable && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
              Remove
            </Button>
          )}
        </div>
      )}
      <MediaPicker
        open={open}
        onOpenChange={setOpen}
        kind={kind}
        selectedId={value?.id}
        onSelect={onChange}
        language={language}
      />
    </div>
  )
}
