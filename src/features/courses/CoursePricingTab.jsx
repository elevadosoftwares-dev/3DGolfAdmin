import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { setPrices } from '@/api/endpoints/courses'
import { usePermission } from '@/auth/usePermission'
import { SubmitButton } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formatMoney, inputToMinor, minorToInput } from '@/lib/content'
import { toastApiError } from '@/lib/formErrors'
import { Permissions } from '@/lib/permissions'
import { useCourseMutation } from './hooks'

/** Must match the API's `SUPPORTED_CURRENCIES`. */
const SUPPORTED_CURRENCIES = (import.meta.env.VITE_SUPPORTED_CURRENCIES || 'GBP,USD,EUR')
  .split(',')
  .map((c) => c.trim().toUpperCase())
  .filter(Boolean)

// A local key for each price row (React list key only). Not crypto.randomUUID(): browsers
// only provide that on HTTPS or localhost, so it crashed the page on a plain-HTTP server.
let rowCounter = 0
const newKey = () => `row-${++rowCounter}`
const toRows = (prices) =>
  prices.map((p) => ({
    key: newKey(),
    currency: p.currency,
    amount: minorToInput(p.amountMinor, p.currency),
  }))

/**
 * Prices per currency. Saved together (the API replaces the whole list).
 * @param {import('./CourseDetailsTab').TabProps} props
 */
function PricesForm({ course }) {
  const canEdit = usePermission(Permissions.COURSES_MANAGE)
  const save = useCourseMutation(course.id, (prices) => setPrices(course.id, prices))
  const [rows, setRows] = useState(() => toRows(course.prices))
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))

  const used = rows.map((r) => r.currency)
  const free = SUPPORTED_CURRENCIES.filter((c) => !used.includes(c))
  const change = (key, patch) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  const onSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    const prices = rows.map((r) => {
      const amountMinor = inputToMinor(r.amount, r.currency)
      if (amountMinor === null) nextErrors[r.key] = 'Enter an amount like 499.00'
      return { currency: r.currency, amountMinor }
    })
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    try {
      const updated = await save.mutateAsync(prices)
      setRows(toRows(updated.prices))
      toast.success('Prices saved')
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-xl gap-4">
      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No prices yet. Without a price the course cannot be bought (payments arrive in a later
          phase).
        </p>
      )}
      <ul className="grid gap-3">
        {rows.map((row) => (
          <li key={row.key} className="grid gap-1.5">
            <div className="flex items-end gap-2">
              <div className="grid w-28 shrink-0 gap-1.5">
                <Label
                  htmlFor={`price-currency-${row.key}`}
                  className="text-xs text-muted-foreground"
                >
                  Currency
                </Label>
                <Select
                  value={row.currency}
                  disabled={!canEdit}
                  onValueChange={(currency) => change(row.key, { currency })}
                >
                  <SelectTrigger id={`price-currency-${row.key}`} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[row.currency, ...free].map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid min-w-0 flex-1 gap-1.5">
                <Label
                  htmlFor={`price-amount-${row.key}`}
                  className="text-xs text-muted-foreground"
                >
                  Amount
                </Label>
                <Input
                  id={`price-amount-${row.key}`}
                  inputMode="decimal"
                  autoComplete="off"
                  disabled={!canEdit}
                  value={row.amount}
                  aria-invalid={errors[row.key] ? true : undefined}
                  aria-describedby={errors[row.key] ? `price-error-${row.key}` : undefined}
                  onChange={(e) => change(row.key, { amount: e.target.value })}
                />
              </div>
              {canEdit && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${row.currency} price`}
                  onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              )}
            </div>
            {errors[row.key] && (
              <p id={`price-error-${row.key}`} className="text-sm font-medium text-destructive">
                {errors[row.key]}
              </p>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={free.length === 0}
            onClick={() =>
              setRows((rs) => [...rs, { key: newKey(), currency: free[0], amount: '' }])
            }
          >
            <Plus aria-hidden="true" /> Add currency
          </Button>
          <SubmitButton pending={save.isPending}>Save prices</SubmitButton>
        </div>
      )}
    </form>
  )
}

/** @param {import('./CourseDetailsTab').TabProps} props */
export function CoursePricingTab(props) {
  const { course } = props
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Prices</h2>
        </CardTitle>
        <CardDescription>
          {course.prices.length > 0
            ? `Current: ${course.prices.map((p) => formatMoney(p.amountMinor, p.currency)).join(' · ')}`
            : 'One price per currency.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <PricesForm
          key={course.prices.map((p) => `${p.currency}${p.amountMinor}`).join()}
          {...props}
        />
      </CardContent>
    </Card>
  )
}
