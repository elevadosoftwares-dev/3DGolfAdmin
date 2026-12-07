import { useState } from 'react'
import { toast } from 'sonner'
import { FormField, SubmitButton } from '@/components/form'
import { LanguageSelect } from '@/components/LanguageSelect'
import { Button } from '@/components/ui/button'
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
import { Textarea } from '@/components/ui/textarea'
import { usePlatformLanguages } from '@/features/pages/usePlatformLanguages'
import { languageName } from '@/lib/content'
import { handleFormError } from '@/lib/formErrors'

/**
 * @typedef {object} TranslateField
 * @property {string} name key in the translation object
 * @property {string} label
 * @property {string | null | undefined} original the default-language text, shown as a hint
 * @property {boolean} [multiline]
 * @property {number} [maxLength]
 * @property {boolean} [required] needed to save a translation (empty everywhere = remove it)
 */

/**
 * @typedef {object} TranslateList
 * @property {string} name key holding an array of strings (e.g. answer options, by position)
 * @property {string} label
 * @property {string[]} originals
 * @property {number} [maxLength]
 */

const blank = (fields, lists, current) => ({
  ...Object.fromEntries(fields.map((f) => [f.name, current?.[f.name] ?? ''])),
  ...Object.fromEntries(
    lists.map((l) => [l.name, l.originals.map((_, i) => current?.[l.name]?.[i] ?? '')]),
  ),
})

/**
 * Edit the other-language versions of a piece of content whose default text lives in its
 * own fields (quiz questions, assessment titles, certificate texts…). Saving with every
 * field empty removes that language.
 * @param {object} props
 * @param {boolean} props.open
 * @param {(open: boolean) => void} props.onOpenChange
 * @param {string} props.title
 * @param {import('react').ReactNode} [props.description]
 * @param {TranslateField[]} props.fields
 * @param {TranslateList[]} [props.lists]
 * @param {Record<string, Record<string, any>> | undefined} props.translations saved translations by language
 * @param {(lang: string, values: Record<string, any>) => Promise<unknown>} props.onSave
 * @param {boolean} props.pending
 */
export function TranslateDialog({
  open,
  onOpenChange,
  title,
  description,
  fields,
  lists = [],
  translations,
  onSave,
  pending,
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {description ??
              'Students whose language is set to the one chosen here see this text. Leave a language empty to show the original.'}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <TranslateForm
            fields={fields}
            lists={lists}
            translations={translations ?? {}}
            onSave={onSave}
            pending={pending}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function TranslateForm({ fields, lists, translations, onSave, pending, onDone }) {
  const { languages, defaultCode } = usePlatformLanguages()
  const others = languages.filter((l) => l.code !== defaultCode)
  const [lang, setLang] = useState(() => others[0]?.code ?? '')
  const [values, setValues] = useState(() => blank(fields, lists, translations[others[0]?.code]))
  const [errors, setErrors] = useState(/** @type {Record<string, string>} */ ({}))

  if (!others.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Only one language is switched on. Add another language under Languages to translate this.
      </p>
    )
  }

  const switchTo = (code) => {
    setLang(code)
    setValues(blank(fields, lists, translations[code]))
    setErrors({})
  }
  const set = (name, value) => setValues((v) => ({ ...v, [name]: value }))
  const langName = languageName(lang, languages)
  const isEmpty =
    fields.every((f) => !String(values[f.name] ?? '').trim()) &&
    lists.every((l) => values[l.name].every((x) => !x.trim()))

  const submit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!isEmpty) {
      for (const f of fields)
        if (f.required && !String(values[f.name]).trim()) next[f.name] = 'Enter a translation'
      for (const l of lists)
        if (values[l.name].some((x) => !x.trim())) next[l.name] = 'Translate every option'
    }
    setErrors(next)
    if (Object.keys(next).length) return
    const body = {
      ...Object.fromEntries(fields.map((f) => [f.name, String(values[f.name]).trim()])),
      ...Object.fromEntries(lists.map((l) => [l.name, values[l.name].map((x) => x.trim())])),
    }
    try {
      await onSave(lang, body)
      toast.success(isEmpty ? `${langName} version removed` : `${langName} version saved`)
      onDone()
    } catch (error) {
      handleFormError(error, {
        setError: (name, { message }) => setErrors((e) => ({ ...e, [name]: message })),
        fields: [...fields.map((f) => f.name), ...lists.map((l) => l.name)],
      })
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <LanguageSelect
        id="translate-language"
        label="Language"
        value={lang}
        onChange={switchTo}
        languages={others}
        translated={Object.keys(translations)}
      />
      {fields.map((f) => {
        const Control = f.multiline ? Textarea : Input
        return (
          <FormField
            key={f.name}
            id={`translate-${f.name}`}
            label={`${f.label} (${langName})`}
            optional={!f.required}
            error={errors[f.name]}
            description={f.original ? <OriginalText text={f.original} /> : undefined}
          >
            <Control
              lang={lang}
              rows={f.multiline ? 4 : undefined}
              maxLength={f.maxLength}
              value={values[f.name]}
              onChange={(e) => set(f.name, e.target.value)}
            />
          </FormField>
        )
      })}
      {lists.map((l) => (
        <fieldset key={l.name} className="grid gap-2">
          <legend className="mb-1 text-sm font-medium">
            {l.label} ({langName})
          </legend>
          {l.originals.map((original, i) => (
            <FormField
              key={i}
              id={`translate-${l.name}-${i}`}
              label={`${i + 1}. ${original}`}
              className="[&_label]:font-normal [&_label]:text-muted-foreground"
            >
              <Input
                lang={lang}
                maxLength={l.maxLength}
                value={values[l.name][i]}
                onChange={(e) => {
                  const list = [...values[l.name]]
                  list[i] = e.target.value
                  set(l.name, list)
                }}
              />
            </FormField>
          ))}
          {errors[l.name] && (
            <p className="text-sm font-medium text-destructive">{errors[l.name]}</p>
          )}
        </fieldset>
      ))}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={pending}>
            Cancel
          </Button>
        </DialogClose>
        <SubmitButton pending={pending}>
          {isEmpty ? `Remove ${langName}` : `Save ${langName}`}
        </SubmitButton>
      </DialogFooter>
    </form>
  )
}

function OriginalText({ text }) {
  return (
    <span className="line-clamp-3 whitespace-pre-line">
      <span className="font-medium">Original: </span>
      {text}
    </span>
  )
}

/**
 * Small badges listing the languages a piece of content is translated into.
 * @param {{ translations: Record<string, unknown> | undefined }} props
 */
export function TranslatedLanguages({ translations }) {
  const codes = Object.keys(translations ?? {})
  if (!codes.length) return null
  return (
    <span className="inline-flex gap-1" aria-label={`Translated into ${codes.join(', ')}`}>
      {codes.map((c) => (
        <span
          key={c}
          className="rounded border px-1.5 py-0.5 text-[0.65rem] font-semibold uppercase text-muted-foreground"
        >
          {c}
        </span>
      ))}
    </span>
  )
}
