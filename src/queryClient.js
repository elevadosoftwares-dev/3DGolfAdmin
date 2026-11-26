import { QueryClient } from '@tanstack/react-query'
import { toApiError } from '@/api/errors'

/**
 * Retry only transient failures (network, 5xx); never 4xx.
 * @param {number} failureCount
 * @param {unknown} error
 */
function shouldRetry(failureCount, error) {
  const { status } = toApiError(error)
  return (status === 0 || status >= 500) && failureCount < 2
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry, staleTime: 30_000, refetchOnWindowFocus: true },
      mutations: { retry: false },
    },
  })
}

export const queryClient = createQueryClient()
