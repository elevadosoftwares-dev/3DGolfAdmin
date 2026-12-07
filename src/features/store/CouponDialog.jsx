import { useState } from 'react'
import { toast } from 'sonner'
import { AlertCircle } from 'lucide-react'
import { ErrorCodes, toApiError } from '@/api/errors'
import { useTimeZone } from '@/auth/authContext'
import { FormField, SubmitButton } from '@/components/form'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CURRENCIES } from '@/lib/payments'
import { couponDraft, couponDraftToBody } from '@/lib/store'
import { useCourses } from '@/features/courses/hooks'
import { useSaveCoupon } from './hooks'

/** API field → form field. */
const FIELD = { startsAt: 'startsOn', percentOff: 'percentOff', amountOffMinor: 'amountOffMinor' }

/** A checkbox with its label and help text. */
function CheckField({ id, label, description, checked, onChange, disabled }) {
  return (
    <div className="flex items-start gap-2">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(v) => onChange(v === true)}
        disabled={disabled}
        aria-describedby={description ? `${id}-desc` : undefined}
        className="mt-0.5"
      />
      <div className="grid gap-0.5">
        <Label htmlFor={id}>{label}</Label>
        {description && (
          <span id={`${id}-desc`} className="text-sm text-muted-foreground">
            {description}
          </span>
        )}
      </div>
    </div>
  )
}

/** Published courses, ticked to limit the coupon to them. */
function CoursePicker({ value, onChange, error, disabled }) {
  const { data, isPending } = useCourses({ sort: 'title', pageSize: 100 })
  const courses = (data?.data ?? []).filter((c) => c.status !== 'draft' || value.includes(c.id))
  const toggle = (id, on) => onChange(on ? [...value, id] : value.filter((v) => v !== id))
  return (
    <fieldset
      className="grid gap-2"
      aria-describedby={error ? 'coupon-courses-error' : undefined}
      aria-invalid={error ? true : undefined}
    >
      <legend className="mb-1 text-sm font-medium">Courses</legend>
      <div className="grid max-h-48 gap-2 overflow-y-auto rounded-md border p-3">
        {isPending ? (
          <span className="text-sm text-muted-foreground">Loading courses…</span>
        ) : courses.length === 0 ? (
          <span className="text-sm text-muted-foreground">No published courses yet.</span>
        ) : (
          courses.map((c) => (
            <div key={c.id} className="flex items-start gap-2">
              <Checkbox
                id={`coupon-course-${c.id}`}
                checked={value.includes(c.id)}
                onCheckedChange={(v) => toggle(c.id, v === true)}
                disabled={disabled}
                className="mt-0.5"
              />
              <Label htmlFor={`coupon-course-${c.id}`} className="font-normal wrap-anywhere">
                {c.title ?? c.slug}
              </Label>
            </div>
          ))
        )}
      </div>
      {error && (
        <p id="coupon-courses-error" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  )
}

/** @param {{ coupon: import('@/api/types').Coupon | null, onDone: () => void }} props */
function CouponForm({ coupon, onDone }) {
  const timeZone = useTimeZone()
  const mutation = useSaveCoupon()
  const [draft, setDraft] = useState(() =>
    couponDraft(coupon, { timeZone, defaultCurrency: CURRENCIES[0] }),
  )
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }))
  const pending = mutation.isPending
  const used = (coupon?.redemptions ?? 0) > 0

  const onSubmit = async (event) => {
    event.preventDefault()
    const { errors: next, body } = couponDraftToBody(draft, { timeZone })
    setErrors(next)
    if (!body) return
    try {
      const saved = await mutation.mutateAsync({ id: coupon?.id, body })
      toast.success(coupon ? `Coupon ${saved.code} saved` : `Coupon ${saved.code} created`)
      onDone()
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.sessionEnded) return
      if (apiError.code === ErrorCodes.COUPON_CODE_TAKEN)
        return setErrors({ code: apiError.message })
      if (apiError.code === ErrorCodes.VALIDATION_ERROR && apiError.details.length) {
        return setErrors(
          Object.fromEntries(apiError.details.map((d) => [FIELD[d.field] ?? d.field, d.message])),
        )
      }
      setErrors({ form: apiError.message })
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      {errors.form && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errors.form}</AlertDescription>
        </Alert>
      )}
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField
          id="coupon-code"
          label="Code"
          error={errors.code}
          description={
            used
              ? 'Already used in orders: changing it stops the old code working.'
              : 'What students type at checkout.'
          }
        >
          <Input
            autoComplete="off"
            maxLength={40}
            className="font-mono uppercase"
            placeholder="WELCOME20"
            value={draft.code}
            onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/\s/g, '') })}
            disabled={pending}
          />
        </FormField>
        <FormField id="coupon-type" label="Discount" error={errors.discountType}>
          <Select
            value={draft.discountType}
            onValueChange={(discountType) => set({ discountType })}
            disabled={pending}
          >
            <SelectTrigger id="coupon-type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="percent">Percentage off</SelectItem>
              <SelectItem value="amount">Fixed amount off</SelectItem>
            </SelectContent>
          </Select>
        </FormField>
      </div>

      {draft.discountType === 'percent' ? (
        <FormField
          id="coupon-percent"
          label="Percentage off"
          error={errors.percentOff}
          className="sm:max-w-40"
        >
          <Input
            inputMode="numeric"
            autoComplete="off"
            placeholder="e.g. 20"
            value={draft.percentOff}
            onChange={(e) => set({ percentOff: e.target.value })}
            disabled={pending}
          />
        </FormField>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] items-start gap-4 sm:max-w-80">
          <FormField
            id="coupon-amount"
            label="Amount off"
            error={errors.amountOffMinor}
            description="Shared across the courses it applies to; never more than their price."
          >
            <Input
              inputMode="decimal"
              autoComplete="off"
              placeholder="e.g. 10.00"
              value={draft.amount}
              onChange={(e) => set({ amount: e.target.value })}
              disabled={pending}
            />
          </FormField>
          <FormField id="coupon-currency" label="Currency" error={errors.currency}>
            <Select
              value={draft.currency}
              onValueChange={(currency) => set({ currency })}
              disabled={pending}
            >
              <SelectTrigger id="coupon-currency" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(CURRENCIES.includes(draft.currency)
                  ? CURRENCIES
                  : [draft.currency, ...CURRENCIES]
                ).map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>
      )}

      <FormField
        id="coupon-description"
        label="Note for staff"
        optional
        error={errors.description}
        description="e.g. Spring newsletter offer. Students don’t see it."
      >
        <Input
          maxLength={200}
          autoComplete="off"
          value={draft.description}
          onChange={(e) => set({ description: e.target.value })}
          disabled={pending}
        />
      </FormField>

      <FormField id="coupon-scope" label="Applies to" error={undefined}>
        <Select
          value={draft.courses}
          onValueChange={(courses) => set({ courses })}
          disabled={pending}
        >
          <SelectTrigger id="coupon-scope" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Every course</SelectItem>
            <SelectItem value="some">Only the courses I choose</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
      {draft.courses === 'some' && (
        <CoursePicker
          value={draft.courseIds}
          onChange={(courseIds) => set({ courseIds })}
          error={errors.courseIds}
          disabled={pending}
        />
      )}

      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField id="coupon-starts" label="First day" optional error={errors.startsOn}>
          <Input
            type="date"
            value={draft.startsOn}
            max={draft.endsOn || undefined}
            onChange={(e) => set({ startsOn: e.target.value })}
            disabled={pending}
          />
        </FormField>
        <FormField id="coupon-ends" label="Last day" optional error={errors.endsAt}>
          <Input
            type="date"
            value={draft.endsOn}
            min={draft.startsOn || undefined}
            onChange={(e) => set({ endsOn: e.target.value })}
            disabled={pending}
          />
        </FormField>
      </div>
      <FormField
        id="coupon-max"
        label="Total uses"
        optional
        error={errors.maxRedemptions}
        description="How many paid orders can use it. Empty = no limit. Each student can use a coupon once."
        className="sm:max-w-60"
      >
        <Input
          inputMode="numeric"
          autoComplete="off"
          value={draft.maxRedemptions}
          onChange={(e) => set({ maxRedemptions: e.target.value })}
          disabled={pending}
        />
      </FormField>
      <CheckField
        id="coupon-new"
        label="First purchase only"
        description="Only students who haven’t bought anything yet can use it."
        checked={draft.newCustomersOnly}
        onChange={(newCustomersOnly) => set({ newCustomersOnly })}
        disabled={pending}
      />
      <CheckField
        id="coupon-active"
        label="On"
        description="Switch off to stop the code working without deleting it."
        checked={draft.isActive}
        onChange={(isActive) => set({ isActive })}
        disabled={pending}
      />
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={pending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={pending}>{coupon ? 'Save coupon' : 'Create coupon'}</SubmitButton>
      </DialogFooter>
    </form>
  )
}

/**
 * Create a coupon (`coupon` null) or edit one.
 * @param {{ open: boolean, coupon: import('@/api/types').Coupon | null, onOpenChange: (open: boolean) => void }} props
 */
export function CouponDialog({ open, coupon, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{coupon ? `Edit ${coupon.code}` : 'New coupon'}</DialogTitle>
          <DialogDescription>
            Students enter the code in their cart. Discounts apply to the course price before tax.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <CouponForm
            key={coupon?.id ?? 'new'}
            coupon={coupon}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
