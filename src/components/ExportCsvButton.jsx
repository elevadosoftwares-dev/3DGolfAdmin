import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { filenameFromDisposition, saveCsv } from '@/lib/download'
import { toastApiError } from '@/lib/formErrors'

/**
 * Downloads a CSV export for the current filters.
 * @param {object} props
 * @param {(params: object) => Promise<{ text: string, filename: string | null }>} props.exportFn
 * @param {object} props.params list filters (without paging)
 * @param {string} props.fallbackName file name when the API doesn't send one
 * @param {string} [props.label]
 */
export function ExportCsvButton({ exportFn, params, fallbackName, label = 'Export CSV' }) {
  const [pending, setPending] = useState(false)

  const onClick = async () => {
    setPending(true)
    try {
      const { text, filename } = await exportFn(params)
      saveCsv(text, filenameFromDisposition(filename, fallbackName))
      toast.success('Export downloaded')
    } catch (error) {
      toastApiError(error)
    } finally {
      setPending(false)
    }
  }

  return (
    <Button variant="outline" onClick={onClick} disabled={pending}>
      {pending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <Download aria-hidden="true" />
      )}
      {label}
    </Button>
  )
}
