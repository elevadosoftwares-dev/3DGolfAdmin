import { useEffect, useRef } from 'react'

/**
 * Returns a function that calls `callback` after `delay` ms without further calls.
 * @template {any[]} A
 * @param {(...args: A) => void} callback
 * @param {number} [delay]
 * @returns {(...args: A) => void}
 */
export function useDebouncedCallback(callback, delay = 300) {
  const timer = useRef(/** @type {ReturnType<typeof setTimeout> | undefined} */ (undefined))
  const latest = useRef(callback)

  useEffect(() => {
    latest.current = callback
  })

  useEffect(() => () => clearTimeout(timer.current), [])

  return (...args) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => latest.current(...args), delay)
  }
}
