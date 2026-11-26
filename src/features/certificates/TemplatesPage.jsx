import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { previewTemplate } from '@/api/endpoints/certificates'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { openBlob } from '@/lib/download'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { useCertificateTemplates, useDeleteTemplate } from './hooks'
import { TemplateDialog } from './TemplateDialog'

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

/** @param {{ template: import('@/api/types').CertificateTemplate, canEdit: boolean, onEdit: () => void, onDelete: () => void }} props */
function TemplateCard({ template, canEdit, onEdit, onDelete }) {
  const [previewing, setPreviewing] = useState(false)
  const preview = async () => {
    setPreviewing(true)
    try {
      await openBlob(() => previewTemplate(template.id), `sample-${template.name}.pdf`)
    } catch (error) {
      toastApiError(error)
    } finally {
      setPreviewing(false)
    }
  }
  return (
    <Card className="overflow-hidden pt-0">
      <div className="h-2" style={{ background: template.accentColor }} aria-hidden="true" />
      <CardHeader>
        <CardTitle>
          <h2 className="text-base wrap-anywhere">{template.name}</h2>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Used by {plural(template.usage.courses, 'course')} ·{' '}
          {plural(template.usage.certificates, 'certificate')} issued
        </p>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-1 rounded-md border bg-muted/30 p-3 text-center text-sm">
          {template.logo && (
            <img
              src={template.logo.url}
              alt=""
              className="mx-auto mb-1 h-10 w-auto max-w-full object-contain"
            />
          )}
          <span className="font-semibold wrap-anywhere" style={{ color: template.accentColor }}>
            {template.heading}
          </span>
          <span className="text-muted-foreground">Student name</span>
          <span className="wrap-anywhere">{template.statement}</span>
          <span className="font-medium">Course or credential</span>
          {template.signatoryName && (
            <span className="mt-1 text-xs text-muted-foreground wrap-anywhere">
              {template.signatoryName}
              {template.signatoryTitle && `, ${template.signatoryTitle}`}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={preview} disabled={previewing}>
            <Eye aria-hidden="true" /> Preview PDF
            <span className="sr-only"> of {template.name}</span>
          </Button>
          {canEdit && (
            <>
              <Button variant="outline" size="sm" onClick={onEdit}>
                <Pencil aria-hidden="true" /> Edit
                <span className="sr-only"> {template.name}</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={onDelete}>
                <Trash2 aria-hidden="true" /> Delete
                <span className="sr-only"> {template.name}</span>
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

/** `/certificates/templates`: reusable certificate designs. */
export function TemplatesPage() {
  const canEdit = usePermission(Permissions.CERTIFICATES_TEMPLATES)
  const { data, isPending, isError, error, refetch } = useCertificateTemplates()
  const remove = useDeleteTemplate()
  const [editing, setEditing] = useState(
    /** @type {{ template: import('@/api/types').CertificateTemplate | null } | null} */ (null),
  )
  const [deleting, setDeleting] = useState(
    /** @type {import('@/api/types').CertificateTemplate | null} */ (null),
  )

  const templates = data?.data ?? []

  return (
    <>
      <Link
        to="/certificates"
        className="touch-target mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Certificates
      </Link>
      <PageHeader
        title="Certificate templates"
        description="Branding for certificates. Choose a template for each course in its Certificate tab."
        actions={
          canEdit && (
            <Button onClick={() => setEditing({ template: null })}>
              <Plus aria-hidden="true" /> New template
            </Button>
          )
        }
      />
      {isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} title="Could not load templates" />
      ) : templates.length === 0 ? (
        <EmptyState
          title="No templates yet"
          description={
            canEdit
              ? 'Create a template with your logo and signature, then switch certificates on for a course.'
              : 'An administrator needs to create one.'
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {templates.map((t) => (
            <li key={t.id} className="grid">
              <TemplateCard
                template={t}
                canEdit={canEdit}
                onEdit={() => setEditing({ template: t })}
                onDelete={() => setDeleting(t)}
              />
            </li>
          ))}
        </ul>
      )}

      <TemplateDialog
        open={Boolean(editing)}
        template={editing?.template ?? null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete “${deleting?.name}”?`}
        description={
          deleting?.usage.courses
            ? `${plural(deleting.usage.courses, 'course')} use this template. Choose another template for them first.`
            : 'Certificates already issued with it are not affected.'
        }
        confirmLabel="Delete template"
        destructive
        pending={remove.isPending}
        onConfirm={async () => {
          try {
            await remove.mutateAsync(/** @type {string} */ (deleting?.id))
            toast.success('Template deleted')
          } catch (err) {
            toastApiError(err)
            throw err
          }
        }}
      />
    </>
  )
}
