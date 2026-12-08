import { useState } from 'react'
import { Captions, Globe, Laptop, LogOut, Mail, ShieldCheck, Smartphone } from 'lucide-react'
import { FormattedDate } from '@/components/FormattedDate'
import { EmptyState, ErrorState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatRelative } from '@/lib/dates'
import { describeUserAgent, parseUserAgent } from '@/lib/userAgent'
import { consentState, EMAIL_SETTING_LABELS, localTimeIn } from '@/lib/userSettings'
import { useUserSettings } from './hooks'

// Most recent devices shown before "Show all".
const SESSIONS_SHOWN = 5

/** @param {{ on: boolean }} props */
function OnOff({ on }) {
  return on ? <Badge>On</Badge> : <Badge variant="secondary">Off</Badge>
}

/** @param {{ label: string, children: import('react').ReactNode, icon?: import('react').ElementType }} props */
function Row({ label, children, icon: Icon }) {
  return (
    <div className="grid min-w-0 gap-1 sm:grid-cols-[12rem_1fr] sm:gap-4">
      <dt className="flex items-center gap-2 text-sm text-muted-foreground">
        {Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />}
        {label}
      </dt>
      <dd className="min-w-0 wrap-anywhere">{children}</dd>
    </div>
  )
}

/**
 * Users → user → Settings: what the user chose in their own account (language, time zone,
 * captions, emails), their consents and signed-in devices. Staff can't change these.
 * @param {{ user: import('@/api/types').User, onSignOutEverywhere?: () => void }} props
 */
export function UserSettingsTab({ user, onSignOutEverywhere }) {
  const { data, isPending, isError, error, refetch } = useUserSettings(user.id)
  const [allSessions, setAllSessions] = useState(false)

  if (isPending) {
    return (
      <div className="grid gap-4" aria-busy="true" aria-label="Loading settings">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    )
  }
  if (isError) {
    return <ErrorState error={error} onRetry={() => refetch()} title="Could not load settings" />
  }

  const { preferences: p, emailSettings, consents, sessions } = data
  const latest = Object.fromEntries(consents.items.map((c) => [c.type, c]))
  const localTime = localTimeIn(p.timezone)
  const isStudent = user.role === 'student'

  const consentRows = [
    { type: 'terms', label: 'Terms of use', current: consents.current.terms },
    { type: 'privacy_policy', label: 'Privacy policy', current: consents.current.privacyPolicy },
    { type: 'marketing', label: 'News and offers', current: null },
  ]

  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        {user.firstName} chooses these in their own account
        {isStudent ? ' in the student app' : ''}; staff can only view them.{' '}
        {p.saved && p.updatedAt ? (
          <>
            Last changed <FormattedDate value={p.updatedAt} />.
          </>
        ) : (
          'Never changed: the defaults apply.'
        )}
      </p>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Language and display</CardTitle>
          <CardDescription>
            Used for the app, course content, emails, receipts and certificates.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4">
            <Row label="Language" icon={Globe}>
              {p.languageName ?? p.languageCode.toUpperCase()}
              {p.languageNativeName && p.languageNativeName !== p.languageName && (
                <span className="text-muted-foreground"> · {p.languageNativeName}</span>
              )}
            </Row>
            <Row label="Time zone">
              {p.timezone}
              {localTime && (
                <span className="text-muted-foreground"> · their time now: {localTime}</span>
              )}
            </Row>
            <Row label="Captions" icon={Captions}>
              <span className="flex flex-wrap items-center gap-2">
                <OnOff on={p.captionsEnabled} />
                <span className="text-sm text-muted-foreground">
                  {p.captionsEnabled
                    ? 'Lesson videos start with subtitles in their language when the video has them.'
                    : 'Lesson videos start without subtitles.'}
                </span>
              </span>
            </Row>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Email notifications</CardTitle>
          <CardDescription>
            Emails switched off here are not sent to {user.firstName} and are listed under Emails as
            “Skipped”. Account, enrolment, payment, support and certificate emails are always sent.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3">
            {Object.entries(EMAIL_SETTING_LABELS).map(([key, label]) => {
              const setting = emailSettings[key]
              return (
                <li key={key} className="grid gap-1.5 rounded-lg border p-3 sm:p-4">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    <Mail className="size-4 text-muted-foreground" aria-hidden="true" />
                    {label}
                    <OnOff on={setting.enabled} />
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Covers: {setting.emails.join(', ')}
                  </p>
                  {setting.skipped > 0 && (
                    <p className="text-sm">
                      {setting.skipped} {setting.skipped === 1 ? 'email' : 'emails'} not sent
                      because this was off · last <FormattedDate value={setting.lastSkippedAt} />
                    </p>
                  )}
                </li>
              )
            })}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Privacy</CardTitle>
          <CardDescription>Their latest answer for each consent.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4">
            {consentRows.map((row) => {
              const item = latest[row.type]
              const { state, label } = consentState(item, row.current)
              const detail = state === 'accepted' && label === 'Yes' ? null : label
              return (
                <Row key={row.type} label={row.label} icon={ShieldCheck}>
                  <span className="flex flex-wrap items-center gap-2">
                    {state === 'accepted' && <Badge>Yes</Badge>}
                    {state === 'outdated' && <Badge variant="outline">Needs update</Badge>}
                    {state === 'declined' && <Badge variant="secondary">No</Badge>}
                    <span className="text-sm text-muted-foreground">
                      {state !== 'declined' && detail}
                      {item && (
                        <>
                          {state !== 'declined' && detail ? ' · ' : ''}
                          <FormattedDate value={item.updatedAt} />
                        </>
                      )}
                    </span>
                  </span>
                </Row>
              )
            })}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1.5">
            <CardTitle className="text-base">Signed-in devices</CardTitle>
            <CardDescription>
              Devices where {user.firstName} is logged in right now.
            </CardDescription>
          </div>
          {onSignOutEverywhere && sessions.length > 0 && (
            <Button variant="outline" size="sm" onClick={onSignOutEverywhere}>
              <LogOut aria-hidden="true" /> Sign out everywhere
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <EmptyState title="Not logged in on any device" />
          ) : (
            <ul className="grid gap-3">
              {(allSessions ? sessions : sessions.slice(0, SESSIONS_SHOWN)).map((s) => {
                const Icon = parseUserAgent(s.userAgent).mobile ? Smartphone : Laptop
                return (
                  <li
                    key={s.id}
                    className="flex min-w-0 items-start gap-3 rounded-lg border p-3 sm:p-4"
                  >
                    <Icon
                      className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <div className="grid min-w-0 gap-0.5">
                      <p className="font-medium wrap-anywhere">{describeUserAgent(s.userAgent)}</p>
                      <p className="text-sm text-muted-foreground wrap-anywhere">
                        IP {s.ipAddress ?? 'unknown'} · Last active {formatRelative(s.lastUsedAt)} (
                        <FormattedDate value={s.lastUsedAt} />) · Signed in{' '}
                        <FormattedDate value={s.createdAt} />
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {sessions.length > SESSIONS_SHOWN && (
            <Button
              variant="link"
              className="mt-2 px-0"
              aria-expanded={allSessions}
              onClick={() => setAllSessions((v) => !v)}
            >
              {allSessions ? 'Show fewer' : `Show all ${sessions.length} devices`}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
