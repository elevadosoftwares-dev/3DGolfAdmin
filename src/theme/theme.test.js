/**
 * Checks that the theme stays readable after brand colours change.
 * Reads brand.css + tokens.css, resolves every token the way the browser does
 * (var() and color-mix(in oklab, ...)), and checks WCAG AA contrast:
 * 4.5:1 for text, 3:1 for input borders.
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'

const dir = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const css = ['brand.css', 'tokens.css']
  .map((f) => readFileSync(path.join(dir, f), 'utf8'))
  .join('\n')

// ---- colour maths ------------------------------------------------------------
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const fromLin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
const clamp = (c) => Math.min(1, Math.max(0, c))

function toOklab(rgb) {
  const [r, g, b] = rgb.map(toLin)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => clamp(fromLin(c)))
}
const luminance = (rgb) => {
  const [r, g, b] = rgb.map(toLin)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const contrast = (x, y) => {
  const [hi, lo] = [luminance(x), luminance(y)].sort((a, b) => b - a)
  return (hi + 0.05) / (lo + 0.05)
}
/** `fg` at `alpha` over `bg` (e.g. Tailwind's bg-destructive/60). */
const over = (fg, alpha, bg) => fg.map((c, i) => c * alpha + bg[i] * (1 - alpha))

// ---- CSS parsing -------------------------------------------------------------
/** @returns {Record<string, Record<string, string>>} selector -> { --var: value } */
function parseBlocks(source) {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, '')
  const blocks = {}
  for (const [, selectors, body] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const decls = Object.fromEntries(
      [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()]),
    )
    for (const sel of selectors.split(',').map((s) => s.trim())) {
      blocks[sel] = { ...blocks[sel], ...decls }
    }
  }
  return blocks
}

/** Split on commas that are not inside parentheses. */
function splitArgs(s) {
  const out = []
  let depth = 0
  let cur = ''
  for (const ch of s) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) {
      out.push(cur.trim())
      cur = ''
    } else cur += ch
  }
  out.push(cur.trim())
  return out
}

function resolver(vars) {
  const resolve = (value) => {
    value = value.trim()
    if (value === 'black') return [0, 0, 0]
    if (value === 'white') return [1, 1, 1]
    let m = /^#([0-9a-f]{6})$/i.exec(value)
    if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255)
    m = /^#([0-9a-f]{3})$/i.exec(value)
    if (m) return [...m[1]].map((h) => parseInt(h + h, 16) / 255)
    m = /^var\((--[\w-]+)\)$/.exec(value)
    if (m) {
      if (!(m[1] in vars)) throw new Error(`Undefined variable ${m[1]}`)
      return resolve(vars[m[1]])
    }
    m = /^color-mix\(\s*in oklab\s*,([\s\S]*)\)$/.exec(value)
    if (m) {
      const [a, b] = splitArgs(m[1])
      const pa = /^(.*?)\s+(\d+(?:\.\d+)?)%$/.exec(a)
      const [colorA, weight] = pa ? [pa[1], Number(pa[2]) / 100] : [a, 0.5]
      const A = toOklab(resolve(colorA))
      const B = toOklab(resolve(b))
      return fromOklab(A.map((v, i) => v * weight + B[i] * (1 - weight)))
    }
    throw new Error(`Cannot resolve colour "${value}"`)
  }
  return (name) => resolve(`var(${name})`)
}

const blocks = parseBlocks(css)
const modes = {
  light: resolver({ ...blocks[':root'] }),
  dark: resolver({ ...blocks[':root'], ...blocks['.dark'] }),
}

// [text, background, minimum ratio, where it is used]
const TEXT = 4.5
const PAIRS = [
  ['--foreground', '--background', TEXT, 'body text'],
  ['--card-foreground', '--card', TEXT, 'card text'],
  ['--popover-foreground', '--popover', TEXT, 'menus, toasts'],
  ['--primary-foreground', '--primary', TEXT, 'primary button'],
  ['--primary', '--background', TEXT, 'links, text-primary'],
  ['--primary', '--card', TEXT, 'links in cards'],
  ['--secondary-foreground', '--secondary', TEXT, 'secondary button/badge'],
  ['--muted-foreground', '--background', TEXT, 'help text'],
  ['--muted-foreground', '--card', TEXT, 'help text in cards'],
  ['--muted-foreground', '--muted', TEXT, 'inactive badge, table header'],
  ['--accent-foreground', '--accent', TEXT, 'hovered menu item'],
  ['--destructive', '--background', TEXT, 'error text'],
  ['--destructive', '--card', TEXT, 'error text in cards'],
  ['--success', '--success-soft', TEXT, 'active badge'],
  ['--warning', '--warning-soft', TEXT, 'pending badge'],
  ['--warning', '--background', TEXT, 'warning text'],
  ['--sidebar-foreground', '--sidebar', TEXT, 'sidebar menu'],
  ['--sidebar-muted-foreground', '--sidebar', TEXT, 'sidebar secondary text'],
  ['--sidebar-accent-foreground', '--sidebar-accent', TEXT, 'active menu item'],
  ['--sidebar-foreground', '--sidebar-accent', TEXT, 'hovered menu item'],
  ['--input', '--background', 3, 'input border'],
  ['--input', '--card', 3, 'input border in cards'],
]

describe.each(Object.entries(modes))('%s theme', (mode, color) => {
  it.each(PAIRS)('%s on %s ≥ %s (%s)', (fg, bg, min) => {
    expect(contrast(color(fg), color(bg))).toBeGreaterThanOrEqual(min)
  })

  it('destructive button text is readable', () => {
    // button.jsx: light `bg-destructive text-white`; dark `dark:bg-destructive/60`.
    const white = [1, 1, 1]
    const bg =
      mode === 'dark'
        ? over(color('--destructive'), 0.6, color('--background'))
        : color('--destructive')
    expect(contrast(white, bg)).toBeGreaterThanOrEqual(TEXT)
  })
})
