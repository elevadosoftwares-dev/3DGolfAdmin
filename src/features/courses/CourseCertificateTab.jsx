import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { toApiError } from '@/api/errors'
import { usePermission } from '@/auth/usePermission'
import { FormField, SubmitButton } from '@/components/form'
import { ErrorState } from '@/components/states'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { parseMonths, VALIDITY_CHOICES, validityText } from '@/lib/certificates'
import { Permissions } from '@/lib/permissions'
import { usePlatformLanguages } from '@/features/pages/usePlatformLanguages'
import {
  useCertificateSettings,
  useCertificateTemplates,
  useSaveCertificateSettings,
} from '@/features/certificates/hooks'

const CUSTOM = 'custom'
const NONE = '__none__'
const linkClass = 'touch-target text-primary underline-offset-4 hover:underline'

/** @param {number | null} months */
function validityChoice(months) {
  if (months === null) return ''
  return VALIDITY_CHOICES.some((c) => c.value === String(months)) ? String(months) : CUSTOM
}

/**
 * @param {{ settings: import('@/api/types').CertificateSettings, templates: import('@/api/types').CertificateTemplate[], canEdit: boolean }} props
 */
function SettingsForm({ settings, templates, canEdit }) {
  const save = useSaveCertificateSettings(settings.courseId)
  const [enabled, setEnabled] = useState(settings.enabled)
  const [templateId, setTemplateId] = useState(settings.template?.id ?? '')
  const [credentialName, setCredentialName] = useState(settings.credentialName ?? '')
  // The credential name in the other languages, printed for students who use them.
  const { languages, defaultCode } = usePlatformLanguages()
  const otherLanguages = languages.filter((l) => l.code !== defaultCode)
  const [credentialNames, setCredentialNames] = useState(
    /** @type {Record<string, string>} */ ({ ...(settings.credentialNameTranslations ?? {}) }),
  )
  const [validity, setValidity] = useState(validityChoice(settings.validityMonths))
  const [months, setMonths] = useState(
    settings.validityMonths ? String(settings.validityMonths) : '',
  )
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))

  const onSubmit = async (event) => {
    event.preventDefault()
    const next = {}
    const validityMonths = validity === CUSTOM ? parseMonths(months) : parseMonths(validity)
    if (validity === CUSTOM && (validityMonths === undefined || validityMonths === null))
      next.months = 'Enter a whole number of months from 1 to 600'
    if (enabled && !templateId) next.templateId = 'Choose a template to switch certificates on'
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      const saved = await save.mutateAsync({
        enabled,
        templateId: templateId || null,
        credentialName: credentialName.trim() || null,
        credentialNameTranslations: Object.fromEntries(
          Object.entries(credentialNames)
            .map(([code, name]) => [code, name.trim()])
            .filter(([, name]) => name),
        ),
        validityMonths: validityMonths ?? null,
      })
      if (saved.issuedNow > 0) {
        toast.success(
          `Saved. ${saved.issuedNow} student${saved.issuedNow === 1 ? '' : 's'} who had already finished got a certificate.`,
        )
      } else toast.success('Certificate settings saved')
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.sessionEnded) return
      const field = apiError.details.find((d) => d.field === 'templateId')
      setErrors(field ? { templateId: field.message } : { form: apiError.message })
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-xl gap-5">
      <div className="flex items-start gap-3">
        <Switch
          id="cert-enabled"
          checked={enabled}
          onCheckedChange={setEnabled}
          disabled={!canEdit}
          aria-describedby="cert-enabled-description"
        />
        <div className="grid gap-1">
          <label htmlFor="cert-enabled" className="text-sm leading-none font-medium">
            Award certificates for this course
          </label>
          <p id="cert-enabled-description" className="text-sm text-muted-foreground">
            Students get one automatically when they finish every lesson and pass every required
            assessment. Switching this on also issues certificates to students who have already
            finished.
          </p>
        </div>
      </div>

      <FormField
        id="cert-template"
        label="Template"
        error={errors.templateId}
        description={
          templates.length === 0 ? (
            <>
              No templates yet.{' '}
              <Link to="/certificates/templates" className={linkClass}>
                Create one
              </Link>
              .
            </>
          ) : (
            <Link to="/certificates/templates" className={linkClass}>
              Manage templates
            </Link>
          )
        }
      >
        <Select
          value={templateId || NONE}
          onValueChange={(v) => setTemplateId(v === NONE ? '' : v)}
          disabled={!canEdit}
        >
          <SelectTrigger
            id="cert-template"
            className="w-full sm:w-72"
            aria-invalid={errors.templateId ? true : undefined}
            aria-describedby={errors.templateId ? 'cert-template-error' : undefined}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>No template</SelectItem>
            {templates.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>

      <FormField
        id="cert-credential"
        label="Credential name"
        optional
        description={`Printed on the certificate. Leave empty to use the course title (“${settings.defaultCredentialName}”).`}
      >
        <Input
          value={credentialName}
          onChange={(e) => setCredentialName(e.target.value)}
          maxLength={200}
          disabled={!canEdit}
          placeholder={settings.defaultCredentialName}
        />
      </FormField>
      {otherLanguages.map((l) => (
        <FormField
          key={l.code}
          id={`cert-credential-${l.code}`}
          label={`Credential name in ${l.name}`}
          optional
          description={`Printed on certificates of students who use ${l.name}. Leave empty to use the name above.`}
        >
          <Input
            lang={l.code}
            value={credentialNames[l.code] ?? ''}
            onChange={(e) => setCredentialNames((n) => ({ ...n, [l.code]: e.target.value }))}
            maxLength={200}
            disabled={!canEdit}
          />
        </FormField>
      ))}

      <div className="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start">
        <FormField id="cert-validity" label="Valid for" description="From the day it is awarded.">
          <Select
            value={validity || NONE}
            onValueChange={(v) => setValidity(v === NONE ? '' : v)}
            disabled={!canEdit}
          >
            <SelectTrigger id="cert-validity" className="w-full sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VALIDITY_CHOICES.map((c) => (
                <SelectItem key={c.value || NONE} value={c.value || NONE}>
                  {c.label}
                </SelectItem>
              ))}
              <SelectItem value={CUSTOM}>Other…</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
        {validity === CUSTOM && (
          <FormField id="cert-months" label="Months" error={errors.months}>
            <Input
              inputMode="numeric"
              value={months}
              onChange={(e) => setMonths(e.target.value)}
              disabled={!canEdit}
              className="w-28"
            />
          </FormField>
        )}
      </div>

      {errors.form && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {errors.form}
        </p>
      )}
      {canEdit && (
        <div>
          <SubmitButton pending={save.isPending}>Save certificate settings</SubmitButton>
        </div>
      )}
    </form>
  )
}

/** @param {import('./CourseDetailsTab').TabProps} props */
export function CourseCertificateTab({ course }) {
  const canEdit = usePermission(Permissions.CERTIFICATES_TEMPLATES)
  const settings = useCertificateSettings(course.id)
  const templates = useCertificateTemplates()
  const counts = settings.data?.certificates

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Certificate</h2>
        </CardTitle>
        <CardDescription>
          {settings.data
            ? settings.data.enabled
              ? `On · ${settings.data.template?.name ?? 'no template'} · ${validityText(settings.data.validityMonths)}`
              : 'Off. Students who finish don’t get a certificate.'
            : 'What students receive when they finish the course.'}
        </CardDescription>
        {counts && counts.active + counts.expired + counts.revoked > 0 && (
          <p className="text-sm">
            <Link to={`/certificates?courseId=${course.id}`} className={linkClass}>
              {counts.active} valid
              {counts.expired > 0 && ` · ${counts.expired} expired`}
              {counts.revoked > 0 && ` · ${counts.revoked} revoked`}
            </Link>
          </p>
        )}
      </CardHeader>
      <CardContent>
        {settings.isPending || templates.isPending ? (
          <div
            className="grid max-w-xl gap-4"
            aria-busy="true"
            aria-label="Loading certificate settings"
          >
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-72" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : settings.isError || templates.isError ? (
          <ErrorState
            error={settings.error ?? templates.error}
            onRetry={() => {
              settings.refetch()
              templates.refetch()
            }}
            title="Could not load the certificate settings"
          />
        ) : (
          <SettingsForm
            key={settings.data.updatedAt ?? 'new'}
            settings={settings.data}
            templates={templates.data.data}
            canEdit={canEdit}
          />
        )}
      </CardContent>
    </Card>
  )
}
