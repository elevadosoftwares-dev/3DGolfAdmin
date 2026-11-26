import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BadgeCheck, CircleAlert, Clock, Loader2, ShieldX } from 'lucide-react'
import { verifyCertificate } from '@/api/endpoints/public'
import { ErrorCodes, toApiError } from '@/api/errors'
import { FormField, SubmitButton } from '@/components/form'
import { Input } from '@/components/ui/input'
import { normaliseCertificateNumber } from '@/lib/certificates'
import { DATE_ONLY, formatDate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { AuthLayout } from '@/features/auth/AuthLayout'

const viewerZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
const day = (iso) => formatDate(iso, viewerZone(), DATE_ONLY)

const OUTCOME = {
  valid: {
    icon: BadgeCheck,
    tone: 'border-success/40 bg-success-soft text-success',
    title: 'Valid certificate',
    text: 'This certificate was issued by 3D Golf and is valid.',
  },
  expired: {
    icon: Clock,
    tone: 'border-warning/40 bg-warning-soft text-warning',
    title: 'Expired certificate',
    text: 'This certificate was issued by 3D Golf but is past its expiry date.',
  },
  revoked: {
    icon: ShieldX,
    tone: 'border-destructive/40 bg-destructive/10 text-destructive',
    title: 'Revoked certificate',
    text: 'This certificate was issued by 3D Golf but has been revoked and is no longer valid.',
  },
  replaced: {
    icon: CircleAlert,
    tone: 'border-border bg-muted text-foreground',
    title: 'Replaced certificate',
    text: 'This certificate was replaced by a newer one and is no longer used.',
  },
}

/** @param {{ result: import('@/api/endpoints/public').CertificateCheck }} props */
function Result({ result }) {
  const outcome = OUTCOME[result.status] ?? OUTCOME.replaced
  const Icon = outcome.icon
  return (
    <div className="grid gap-4" role="status">
      <div className={cn('flex items-start gap-3 rounded-lg border p-3', outcome.tone)}>
        <Icon className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
        <div className="grid gap-0.5">
          <p className="font-semibold">{outcome.title}</p>
          <p className="text-sm">{outcome.text}</p>
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-muted-foreground">Certificate ID</dt>
        <dd className="font-mono font-medium">{result.number}</dd>
        <dt className="text-muted-foreground">Awarded to</dt>
        <dd className="font-medium wrap-anywhere">{result.studentName}</dd>
        <dt className="text-muted-foreground">Credential</dt>
        <dd className="wrap-anywhere">{result.credentialName}</dd>
        {result.courseTitle && result.courseTitle !== result.credentialName && (
          <>
            <dt className="text-muted-foreground">Course</dt>
            <dd className="wrap-anywhere">{result.courseTitle}</dd>
          </>
        )}
        <dt className="text-muted-foreground">Awarded</dt>
        <dd>{day(result.awardedAt)}</dd>
        <dt className="text-muted-foreground">
          {result.status === 'expired' ? 'Expired' : 'Expires'}
        </dt>
        <dd>{result.expiresAt ? day(result.expiresAt) : 'No expiry date'}</dd>
        {result.revokedAt && (
          <>
            <dt className="text-muted-foreground">Revoked</dt>
            <dd>{day(result.revokedAt)}</dd>
          </>
        )}
        {result.replacedBy && (
          <>
            <dt className="text-muted-foreground">Replaced by</dt>
            <dd>
              <Link
                to={`/student/verify/${encodeURIComponent(result.replacedBy)}`}
                className="touch-target font-mono text-primary underline-offset-4 hover:underline"
              >
                {result.replacedBy}
              </Link>
            </dd>
          </>
        )}
      </dl>
    </div>
  )
}

/** The certificate ID box. */
function LookupForm({ initial }) {
  const navigate = useNavigate()
  const [value, setValue] = useState(initial)
  const [error, setError] = useState('')
  const onSubmit = (event) => {
    event.preventDefault()
    const number = normaliseCertificateNumber(value).trim()
    if (!number) return setError('Enter the certificate ID printed on the certificate')
    setError('')
    navigate(`/student/verify/${encodeURIComponent(number)}`)
  }
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-3" role="search">
      <FormField
        id="certificate-number"
        label="Certificate ID"
        error={error || undefined}
        description="Printed at the bottom of the certificate, e.g. 3DG-7K2M-QX9P."
      >
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={40}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="font-mono"
        />
      </FormField>
      <SubmitButton variant="outline">Check certificate</SubmitButton>
    </form>
  )
}

/**
 * `/student/verify` and `/student/verify/:number`: anyone can check a certificate here.
 * The QR code and link printed on each certificate open this page.
 */
export function VerifyCertificatePage() {
  const { number: raw } = useParams()
  const number = raw ? normaliseCertificateNumber(raw) : ''
  const check = useQuery({
    queryKey: ['verify-certificate', number],
    queryFn: () => verifyCertificate(number),
    enabled: Boolean(number),
    retry: false,
    staleTime: 0,
  })
  const apiError = check.isError ? toApiError(check.error) : null

  return (
    <AuthLayout
      label="Certificates"
      title="Check a certificate"
      description="Confirm that a 3D Golf certificate is genuine and still valid."
    >
      <div className="grid gap-6">
        {number &&
          (check.isPending ? (
            <p className="flex items-center gap-2 text-sm" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Checking {number}…
            </p>
          ) : check.isSuccess ? (
            <Result result={check.data} />
          ) : (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-destructive"
            >
              <CircleAlert className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
              <div className="grid gap-0.5">
                <p className="font-semibold">
                  {apiError?.code === ErrorCodes.CERTIFICATE_NOT_FOUND ||
                  apiError?.code === ErrorCodes.VALIDATION_ERROR
                    ? 'No certificate found'
                    : 'Could not check the certificate'}
                </p>
                <p className="text-sm">
                  {apiError?.code === ErrorCodes.VALIDATION_ERROR
                    ? 'No certificate has this ID. Check it and try again.'
                    : apiError?.message}
                </p>
              </div>
            </div>
          ))}
        <LookupForm key={number} initial={number} />
      </div>
    </AuthLayout>
  )
}
