import { useState } from 'react'
import { Download, Loader2, UserX } from 'lucide-react'
import { toast } from 'sonner'
import { exportUserData } from '@/api/endpoints/users'
import { usePermission } from '@/auth/usePermission'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormField } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { filenameFromDisposition, saveBlob } from '@/lib/download'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { useAnonymiseUser } from './hooks'

/** Downloads everything stored about the user as a JSON file. */
export function DownloadDataButton({ userId, variant = 'outline' }) {
  const [pending, setPending] = useState(false)
  const onClick = async () => {
    setPending(true)
    try {
      const { text, filename } = await exportUserData(userId)
      saveBlob(
        new Blob([text], { type: 'application/json' }),
        filenameFromDisposition(filename, `personal-data-${userId.slice(0, 8)}.json`),
      )
      toast.success('Data file downloaded')
    } catch (error) {
      toastApiError(error)
    } finally {
      setPending(false)
    }
  }
  return (
    <Button variant={variant} onClick={onClick} disabled={pending}>
      {pending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <Download aria-hidden="true" />
      )}
      Download personal data
    </Button>
  )
}

/**
 * Closes a student's account for good (right to erasure). Asks the person to type the
 * student's email to confirm.
 * @param {{ user: { id: string, email: string, name: string }, ticketId?: string, onDone?: () => void }} props
 */
export function AnonymiseButton({ user, ticketId, onDone }) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const mutation = useAnonymiseUser()
  const matches = typed.trim().toLowerCase() === user.email.toLowerCase()

  const onConfirm = async () => {
    if (!matches) {
      setTried(true)
      throw new Error('not confirmed')
    }
    try {
      await mutation.mutateAsync({
        id: user.id,
        reason: reason.trim() || undefined,
        ticketId,
      })
      toast.success(`${user.name || 'The student'}’s account was closed and their details removed`)
      onDone?.()
    } catch (error) {
      toastApiError(error)
      throw error
    }
  }

  return (
    <>
      <Button
        variant="outline"
        className="text-destructive hover:text-destructive"
        onClick={() => {
          setTyped('')
          setReason('')
          setTried(false)
          setOpen(true)
        }}
      >
        <UserX aria-hidden="true" /> Delete personal data
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete this student’s personal data?"
        destructive
        pending={mutation.isPending}
        confirmLabel="Delete personal data"
        onConfirm={onConfirm}
        description={
          <>
            <p>
              Their name, email, phone and photo are removed, they are logged out and can’t log in
              again, and their other help requests are deleted. Course progress, results,
              certificates and payments are kept without their name, for your records.
            </p>
            <p className="font-medium text-foreground">This can’t be undone.</p>
            <FormField id="anonymise-reason" label="Reason" optional>
              <Input
                value={reason}
                maxLength={500}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Student asked for their account to be deleted"
              />
            </FormField>
            <FormField
              id="anonymise-confirm"
              label={`Type ${user.email} to confirm`}
              error={(typed || tried) && !matches ? 'Type the student’s email exactly' : undefined}
            >
              <Input value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
            </FormField>
          </>
        }
      />
    </>
  )
}

/**
 * Data access and erasure for a student, for staff who manage users.
 * @param {{ user: { id: string, email: string, name: string, anonymised?: boolean }, ticketId?: string }} props
 */
export function PrivacyActions({ user, ticketId }) {
  const canManage = usePermission(Permissions.USERS_MANAGE)
  if (!canManage) {
    return (
      <p className="text-sm text-muted-foreground">
        Someone who can manage users needs to handle this request.
      </p>
    )
  }
  if (user.anonymised) {
    return (
      <p className="text-sm text-muted-foreground">This student’s personal data was deleted.</p>
    )
  }
  return (
    <div className="flex flex-wrap gap-2">
      <DownloadDataButton userId={user.id} />
      <AnonymiseButton user={user} ticketId={ticketId} />
    </div>
  )
}
