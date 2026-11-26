import { useState } from 'react'
import { toast } from 'sonner'
import { toApiError } from '@/api/errors'
import { FormField, SubmitButton } from '@/components/form'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { AssetField } from '@/features/media/AssetField'
import { useSaveTemplate } from './hooks'

const DEFAULTS = {
  name: '',
  heading: 'Certificate of Completion',
  statement: 'has successfully completed',
  footerText: '',
  signatoryName: '',
  signatoryTitle: '',
  accentColor: '#3F8F1F',
  logo: null,
  signature: null,
}

const COLOR = /^#[0-9A-Fa-f]{6}$/
/** API field → form field. */
const FIELD = { logoAssetId: 'logo', signatureAssetId: 'signature' }

/** @param {import('@/api/types').CertificateTemplate | null} template */
function initialValues(template) {
  if (!template) return { ...DEFAULTS }
  return {
    name: template.name,
    heading: template.heading,
    statement: template.statement,
    footerText: template.footerText ?? '',
    signatoryName: template.signatoryName ?? '',
    signatoryTitle: template.signatoryTitle ?? '',
    accentColor: template.accentColor,
    logo: template.logo,
    signature: template.signature,
  }
}

function TemplateForm({ template, onDone }) {
  const mutation = useSaveTemplate()
  const [values, setValues] = useState(() => initialValues(template))
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))
  const [formError, setFormError] = useState('')
  const set = (field) => (value) => setValues((v) => ({ ...v, [field]: value }))
  const text = (field) => (e) => set(field)(e.target.value)

  const onSubmit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!values.name.trim()) next.name = 'Give the template a name'
    if (!values.heading.trim()) next.heading = 'Required'
    if (!values.statement.trim()) next.statement = 'Required'
    if (!COLOR.test(values.accentColor)) next.accentColor = 'Use a colour like #3F8F1F'
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length) return
    try {
      const saved = await mutation.mutateAsync({
        id: template?.id,
        name: values.name.trim(),
        heading: values.heading.trim(),
        statement: values.statement.trim(),
        footerText: values.footerText.trim() || null,
        signatoryName: values.signatoryName.trim() || null,
        signatoryTitle: values.signatoryTitle.trim() || null,
        accentColor: values.accentColor.toUpperCase(),
        logoAssetId: values.logo?.id ?? null,
        signatureAssetId: values.signature?.id ?? null,
      })
      toast.success(template ? 'Template saved' : `Template “${saved.name}” created`)
      onDone(saved)
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.sessionEnded) return
      const fieldErrors = {}
      for (const d of apiError.details) {
        const field = FIELD[d.field] ?? d.field
        if (field && field in DEFAULTS && !fieldErrors[field]) fieldErrors[field] = d.message
      }
      if (Object.keys(fieldErrors).length) setErrors(fieldErrors)
      else setFormError(apiError.message)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormField
        id="template-name"
        label="Name"
        error={errors.name}
        description="For staff only; not printed."
      >
        <Input value={values.name} onChange={text('name')} maxLength={120} autoComplete="off" />
      </FormField>
      <FormField id="template-heading" label="Heading" error={errors.heading}>
        <Input value={values.heading} onChange={text('heading')} maxLength={120} />
      </FormField>
      <FormField
        id="template-statement"
        label="Statement"
        error={errors.statement}
        description="Printed between the student’s name and the credential."
      >
        <Input value={values.statement} onChange={text('statement')} maxLength={300} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="template-signatory" label="Signatory name" optional>
          <Input value={values.signatoryName} onChange={text('signatoryName')} maxLength={120} />
        </FormField>
        <FormField id="template-signatory-title" label="Signatory title" optional>
          <Input
            value={values.signatoryTitle}
            onChange={text('signatoryTitle')}
            maxLength={120}
            placeholder="e.g. Head Coach"
          />
        </FormField>
      </div>
      <FormField
        id="template-footer"
        label="Footer text"
        optional
        description="Small print at the bottom, e.g. accreditation details."
      >
        <Textarea
          rows={2}
          value={values.footerText}
          onChange={text('footerText')}
          maxLength={500}
        />
      </FormField>
      <div className="flex items-start gap-2">
        <input
          type="color"
          aria-label="Colour picker"
          value={COLOR.test(values.accentColor) ? values.accentColor : '#3F8F1F'}
          onChange={text('accentColor')}
          className="mt-5 h-9 w-12 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
        />
        <FormField
          id="template-color"
          label="Accent colour"
          error={errors.accentColor}
          description="Used for the border and heading."
          className="min-w-0 flex-1"
        >
          <Input
            value={values.accentColor}
            onChange={text('accentColor')}
            maxLength={7}
            className="w-32 font-mono"
            autoComplete="off"
          />
        </FormField>
      </div>
      <div className="grid gap-1.5">
        <span id="template-logo-label" className="text-sm font-medium">
          Logo <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        <AssetField
          id="template-logo"
          kind="image"
          value={values.logo}
          onChange={set('logo')}
          preview
          aria-labelledby="template-logo-label"
        />
        <p className="text-sm text-muted-foreground">PNG or JPEG.</p>
        {errors.logo && <p className="text-sm font-medium text-destructive">{errors.logo}</p>}
      </div>
      <div className="grid gap-1.5">
        <span id="template-signature-label" className="text-sm font-medium">
          Signature image <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        <AssetField
          id="template-signature"
          kind="image"
          value={values.signature}
          onChange={set('signature')}
          preview
          aria-labelledby="template-signature-label"
        />
        <p className="text-sm text-muted-foreground">
          PNG with a transparent background works best.
        </p>
        {errors.signature && (
          <p className="text-sm font-medium text-destructive">{errors.signature}</p>
        )}
      </div>
      {template && template.usage.certificates > 0 && (
        <p className="text-sm text-muted-foreground">
          Certificates already issued keep the design they were issued with. Reissue one to apply
          these changes to it.
        </p>
      )}
      {formError && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {formError}
        </p>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={mutation.isPending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={mutation.isPending}>
          {template ? 'Save template' : 'Create template'}
        </SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Create (`template` null) or edit a certificate template.
 * @param {{ open: boolean, template: import('@/api/types').CertificateTemplate | null, onOpenChange: (open: boolean) => void }} props
 */
export function TemplateDialog({ open, template, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{template ? 'Edit template' : 'New certificate template'}</DialogTitle>
          <DialogDescription>
            The student’s name, credential, award date and certificate ID are added when a
            certificate is issued.
          </DialogDescription>
        </DialogHeader>
        {open && <TemplateForm template={template} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
