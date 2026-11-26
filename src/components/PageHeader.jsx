/**
 * Page title with optional description and actions. On narrow screens the actions
 * move below the title; long titles and descriptions (e.g. emails) wrap.
 * @param {{ title: import('react').ReactNode, description?: import('react').ReactNode, actions?: import('react').ReactNode }} props
 */
export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 flex-[1_1_16rem]">
        <h1 className="text-xl font-semibold tracking-tight wrap-anywhere sm:text-2xl">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-muted-foreground wrap-anywhere sm:text-base">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
