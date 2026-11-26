import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Read and update query-string params, so filters, sort and page survive links and the back button.
 * @returns {{
 *   params: URLSearchParams,
 *   get: (key: string, fallback?: string) => string,
 *   getPage: () => number,
 *   update: (changes: Record<string, string | number | null | undefined>, options?: { replace?: boolean, resetPage?: boolean }) => void,
 * }}
 */
export function useUrlParams() {
  const [params, setParams] = useSearchParams()

  const get = useCallback((key, fallback = '') => params.get(key) ?? fallback, [params])

  const getPage = useCallback(() => {
    const page = Number.parseInt(params.get('page') ?? '1', 10)
    return Number.isFinite(page) && page >= 1 ? page : 1
  }, [params])

  const update = useCallback(
    (changes, { replace = false, resetPage = true } = {}) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === undefined || value === '') next.delete(key)
            else next.set(key, String(value))
          }
          if (resetPage && !('page' in changes)) next.delete('page')
          if (next.get('page') === '1') next.delete('page')
          return next
        },
        { replace },
      )
    },
    [setParams],
  )

  return { params, get, getPage, update }
}

/**
 * Remove empty values so query keys and requests stay clean.
 * @template {Record<string, unknown>} T
 * @param {T} object
 * @returns {Partial<T>}
 */
export function compact(object) {
  return Object.fromEntries(
    Object.entries(object).filter(([, v]) => v !== '' && v !== null && v !== undefined),
  )
}
