import { Children, cloneElement, isValidElement, useState } from 'react'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/**
 * A labelled form field. Wires `id`, `aria-invalid` and `aria-describedby` onto its child control.
 * @param {object} props
 * @param {string} props.id
 * @param {string} props.label
 * @param {string} [props.error]
 * @param {import('react').ReactNode} [props.description]
 * @param {boolean} [props.optional]
 * @param {string} [props.className]
 * @param {import('react').ReactElement} props.children the control
 */
export function FormField({ id, label, error, description, optional, className, children }) {
  const descriptionId = description ? `${id}-description` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [descriptionId, errorId].filter(Boolean).join(' ') || undefined
  const control = Children.only(children)
  const wiring = {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  }
  const wire = (element) => (isValidElement(element) ? cloneElement(element, wiring) : element)
  // A react-hook-form <Controller> renders the real control, so wire what it renders.
  const render = isValidElement(control) ? control.props.render : undefined
  const wired =
    typeof render === 'function'
      ? cloneElement(control, { render: (args) => wire(render(args)) })
      : wire(control)

  return (
    <div className={cn('grid gap-1.5', className)}>
      <Label htmlFor={id}>
        {label}
        {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </Label>
      {wired}
      {description && (
        <div id={descriptionId} className="text-sm text-muted-foreground">
          {description}
        </div>
      )}
      {error && (
        <p id={errorId} className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

/**
 * Password input with a show/hide toggle.
 * @param {import('react').ComponentProps<'input'>} props
 */
export function PasswordInput({ className, ...props }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Input type={visible ? 'text' : 'password'} className={cn('pr-10', className)} {...props} />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute top-0 right-0 h-full px-3 hover:bg-transparent"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
      >
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </Button>
    </div>
  )
}

/**
 * The password rules, ticked off as the user types.
 * @param {{ value?: string, id?: string }} props
 */
export function PasswordRules({ value = '', id }) {
  const rules = [
    ['At least 8 characters', value.length >= 8],
    ['At least one letter', /[A-Za-z]/.test(value)],
    ['At least one number', /\d/.test(value)],
  ]
  return (
    <ul id={id} className="grid gap-0.5 text-sm" aria-label="Password rules">
      {rules.map(([label, met]) => (
        <li key={label} className={met ? 'text-primary' : 'text-muted-foreground'}>
          <span aria-hidden="true">{met ? '✓' : '•'}</span> {label}
          <span className="sr-only">{met ? ' (met)' : ' (not met)'}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Submit button that is disabled and shows a spinner while `pending`, so a double click
 * cannot send the request twice.
 * @param {import('react').ComponentProps<typeof Button> & { pending?: boolean }} props
 */
export function SubmitButton({ pending, disabled, children, ...props }) {
  return (
    <Button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending || undefined}
      {...props}
    >
      {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
      {children}
    </Button>
  )
}
