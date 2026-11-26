import { useLanguages } from '@/features/account/hooks'

/**
 * Active platform languages, shaped for `<LanguageSelect>`. Uses the public list so
 * editors with only `pages.manage` (no `courses.read`) can load it.
 * @returns {{ languages: import('@/api/types').AdminLanguage[], defaultCode: string | undefined, isPending: boolean }}
 */
export function usePlatformLanguages() {
  const { data = [], isPending } = useLanguages()
  const languages = data.map((l) => ({ ...l, isActive: true, createdAt: '' }))
  return { languages, defaultCode: data.find((l) => l.isDefault)?.code ?? data[0]?.code, isPending }
}
