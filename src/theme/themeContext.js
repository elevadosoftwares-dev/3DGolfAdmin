import { createContext, useContext } from 'react'

/**
 * `system` follows the operating system setting.
 * @typedef {'light' | 'dark' | 'system'} ThemePreference
 */

/** Used when the user has not chosen yet. The website is dark, so the admin panel defaults to dark. */
export const DEFAULT_THEME = 'dark'

/** localStorage key. index.html reads the same key to apply the theme before React loads. */
export const THEME_STORAGE_KEY = '3dg.admin.theme'

export const THEME_OPTIONS = /** @type {const} */ (['light', 'dark', 'system'])

/**
 * @typedef {object} ThemeContextValue
 * @property {ThemePreference} theme what the user chose
 * @property {'light' | 'dark'} resolvedTheme what is shown (system resolved)
 * @property {(theme: ThemePreference) => void} setTheme
 */

/** @type {import('react').Context<ThemeContextValue | null>} */
export const ThemeContext = createContext(null)

/** @returns {ThemeContextValue} */
export function useTheme() {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>')
  return value
}
