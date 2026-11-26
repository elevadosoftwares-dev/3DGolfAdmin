import { Controller } from 'react-hook-form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { roleLabel } from '@/lib/permissions'

/**
 * Role picker bound to a React Hook Form field. Use inside <FormField>, which supplies
 * `id`, `aria-invalid` and `aria-describedby`. Roles the viewer can't give are listed
 * but disabled, so people can see they exist.
 * @param {object} props
 * @param {import('react-hook-form').Control<any>} props.control
 * @param {string} props.name
 * @param {import('@/api/types').Role[]} props.roles every role
 * @param {string[]} props.allowed names of roles that can be chosen
 * @param {boolean} [props.disabled]
 */
export function RoleSelect({ control, name, roles, allowed, disabled, ...aria }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => {
        const known = roles.some((r) => r.name === field.value)
        return (
          <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
            <SelectTrigger className="w-full" onBlur={field.onBlur} ref={field.ref} {...aria}>
              <SelectValue placeholder={roles.length ? 'Choose a role' : 'Loading roles…'} />
            </SelectTrigger>
            <SelectContent>
              {/* Keep the current value visible even before the roles load. */}
              {!known && field.value && (
                <SelectItem value={field.value} disabled>
                  {roleLabel(field.value)}
                </SelectItem>
              )}
              {roles.map((r) => (
                <SelectItem
                  key={r.name}
                  value={r.name}
                  disabled={!allowed.includes(r.name) && r.name !== field.value}
                >
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      }}
    />
  )
}
