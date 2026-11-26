import { useEffect } from 'react'
import { useBlocker } from 'react-router-dom'

/**
 * Warn before leaving with unsaved changes: in-app navigation is blocked (render a dialog
 * from the returned blocker), and closing/reloading the tab shows the browser prompt.
 * @param {boolean} when
 * @returns {import('react-router-dom').Blocker}
 */
export function useUnsavedChangesWarning(when) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (!when) return
    const onBeforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [when])

  return blocker
}
