import { useRef } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useMe } from '@/auth/authContext'
import { FormField, SubmitButton } from '@/components/form'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { MEDIA_KINDS } from '@/lib/content'
import { toastApiError } from '@/lib/formErrors'
import { handleFormError } from '@/lib/formErrors'
import { nameSchema, phoneSchema } from '@/lib/schemas'
import { useAvatar, useUpdateProfile } from './hooks'

const MAX_AVATAR_BYTES = 10 * 1024 * 1024

/** Profile photo: PNG, JPEG or WebP up to 10 MB. Shown in the sidebar. */
function AvatarSection({ me }) {
  const { upload, remove } = useAvatar()
  const inputRef = useRef(null)
  const busy = upload.isPending || remove.isPending
  const initials = `${me.firstName?.[0] ?? ''}${me.lastName?.[0] ?? ''}`.toUpperCase()

  const onFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('Choose an image of 10 MB or less.')
      return
    }
    try {
      await upload.mutateAsync(file)
      toast.success('Profile photo updated')
    } catch (error) {
      toastApiError(error)
    }
  }

  const onRemove = async () => {
    try {
      await remove.mutateAsync()
      toast.success('Profile photo removed')
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <div className="mb-6 flex flex-wrap items-center gap-4">
      <Avatar className="size-16">
        {me.avatarUrl && <AvatarImage src={me.avatarUrl} alt="" />}
        <AvatarFallback className="font-heading text-lg">{initials || '?'}</AvatarFallback>
      </Avatar>
      <div className="grid gap-2">
        <div className="flex flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={MEDIA_KINDS.image.accept}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={onFile}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {upload.isPending ? 'Uploading…' : me.avatarUrl ? 'Change photo' : 'Upload photo'}
          </Button>
          {me.avatarUrl && (
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onRemove}>
              Remove
            </Button>
          )}
        </div>
        <p className="text-sm text-muted-foreground">PNG, JPEG or WebP, up to 10 MB.</p>
      </div>
    </div>
  )
}

const schema = z.object({
  firstName: nameSchema('first name'),
  lastName: nameSchema('last name'),
  phone: phoneSchema,
})

/** @param {{ me: import('@/api/types').Me }} props */
function ProfileForm({ me }) {
  const mutation = useUpdateProfile()
  const original = { firstName: me.firstName, lastName: me.lastName, phone: me.phone ?? '' }
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: original })

  const onSubmit = async (values) => {
    const changes = Object.fromEntries(
      Object.entries(values).filter(([key, value]) => original[key] !== value),
    )
    if (Object.keys(changes).length === 0) {
      toast.info('No changes to save')
      return
    }
    try {
      const updated = await mutation.mutateAsync(changes)
      reset({
        firstName: updated.firstName,
        lastName: updated.lastName,
        phone: updated.phone ?? '',
      })
      toast.success('Profile updated')
    } catch (error) {
      handleFormError(error, { setError, fields: ['firstName', 'lastName', 'phone'] })
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid max-w-xl gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="profile-firstName" label="First name" error={errors.firstName?.message}>
          <Input autoComplete="given-name" {...register('firstName')} />
        </FormField>
        <FormField id="profile-lastName" label="Last name" error={errors.lastName?.message}>
          <Input autoComplete="family-name" {...register('lastName')} />
        </FormField>
      </div>
      <FormField
        id="profile-phone"
        label="Phone"
        optional
        error={errors.phone?.message}
        description="Leave empty to remove your phone number."
      >
        <Input type="tel" autoComplete="tel" {...register('phone')} />
      </FormField>
      <FormField
        id="profile-email"
        label="Email"
        description="To change your email, use the Security tab."
      >
        <Input value={me.email} readOnly disabled />
      </FormField>
      <div>
        <SubmitButton pending={mutation.isPending}>Save profile</SubmitButton>
      </div>
    </form>
  )
}

export function ProfileTab() {
  const me = useMe()
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Profile</h2>
        </CardTitle>
        <CardDescription>Your photo, name and phone number.</CardDescription>
      </CardHeader>
      <CardContent>
        {me && (
          <>
            <AvatarSection me={me} />
            <ProfileForm me={me} />
          </>
        )}
      </CardContent>
    </Card>
  )
}
