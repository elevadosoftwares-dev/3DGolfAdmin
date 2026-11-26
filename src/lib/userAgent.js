/**
 * Minimal user-agent parsing for the sessions list ("Chrome on Windows").
 * Written in-house: ua-parser-js v2 is AGPL-licensed.
 * @module lib/userAgent
 */

/** Order matters: Edge and Opera also contain "Chrome", Chrome also contains "Safari". */
const BROWSERS = [
  ['Edge', /Edg(?:e|A|iOS)?\/([\d.]+)/],
  ['Opera', /(?:OPR|Opera)\/([\d.]+)/],
  ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
  ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/],
  ['Safari', /Version\/([\d.]+).*Safari/],
  ['Postman', /PostmanRuntime\/([\d.]+)/],
  ['curl', /curl\/([\d.]+)/],
]

const SYSTEMS = [
  ['iOS', /iPhone|iPad|iPod/],
  ['Android', /Android/],
  ['ChromeOS', /CrOS/],
  ['Windows', /Windows/],
  ['macOS', /Mac OS X|Macintosh/],
  ['Linux', /Linux/],
]

/**
 * @typedef {object} ParsedUserAgent
 * @property {string | null} browser
 * @property {string | null} browserVersion major version
 * @property {string | null} os
 * @property {boolean} mobile
 */

/**
 * @param {string | null | undefined} ua
 * @returns {ParsedUserAgent}
 */
export function parseUserAgent(ua) {
  const source = ua || ''
  let browser = null
  let browserVersion = null
  for (const [name, pattern] of BROWSERS) {
    const match = pattern.exec(source)
    if (match) {
      browser = name
      browserVersion = match[1]?.split('.')[0] ?? null
      break
    }
  }
  const os = SYSTEMS.find(([, pattern]) => pattern.test(source))?.[0] ?? null
  return { browser, browserVersion, os, mobile: /Mobi|iPhone|Android/.test(source) }
}

/**
 * A readable device description, e.g. "Chrome 131 on Windows".
 * Falls back to the raw string, or "Unknown device".
 * @param {string | null | undefined} ua
 * @returns {string}
 */
export function describeUserAgent(ua) {
  const { browser, browserVersion, os } = parseUserAgent(ua)
  if (browser && os) return `${browser}${browserVersion ? ` ${browserVersion}` : ''} on ${os}`
  if (browser) return `${browser}${browserVersion ? ` ${browserVersion}` : ''}`
  if (os) return `Browser on ${os}`
  return ua ? ua.slice(0, 60) : 'Unknown device'
}
