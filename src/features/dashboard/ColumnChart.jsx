import { useEffect, useRef, useState } from 'react'
import { niceScale } from '@/lib/dashboard'

const HEIGHT = 200
const PAD = { top: 8, right: 4, bottom: 24, left: 44 }

/** Width of the element, kept up to date as it resizes. */
function useWidth() {
  const ref = useRef(/** @type {HTMLDivElement | null} */ (null))
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}

/** A bar with a 4px rounded top, flat on the baseline. */
function barPath(x, y, w, h) {
  if (h <= 0) return ''
  const r = Math.min(4, w / 2, h)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

/**
 * Single-series column chart over days, with a hover tooltip and a table for screen readers.
 * @param {object} props
 * @param {{ date: string, value: number }[]} props.data one point per day, oldest first
 * @param {string} props.label what the values are, e.g. "New enrolments"
 * @param {(v: number) => string} [props.format] value formatting (axis and tooltip)
 * @param {(date: string) => string} props.formatDay
 * @param {[string, string]} [props.periodName] singular and plural name of a column (default day)
 */
export function ColumnChart({
  data,
  label,
  format = String,
  formatDay,
  periodName = ['Day', 'days'],
}) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(/** @type {number | null} */ (null))
  const values = data.map((d) => d.value)
  const { max, ticks } = niceScale(values)
  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const slot = data.length ? plotW / data.length : 0
  const gap = slot > 8 ? 2 : slot > 4 ? 1 : 0
  const barW = Math.max(1, Math.min(28, slot - gap))
  const y = (v) => PAD.top + plotH - (v / max) * plotH
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(plotW / 64))))
  const total = values.reduce((a, b) => a + b, 0)
  const active = hover != null ? data[hover] : null

  return (
    <div className="grid min-w-0 gap-2">
      <div ref={ref} className="relative w-full min-w-0" style={{ height: HEIGHT }}>
        {width > 0 && (
          // Positioned so the drawn width never holds the box open: the chart can shrink
          // when the window gets narrower, and it is redrawn at the new width.
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={`${label}: ${format(total)} in total over ${data.length} ${periodName[1]}`}
            onMouseLeave={() => setHover(null)}
            className="absolute top-0 left-0 block overflow-visible"
          >
            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(t)}
                  y2={y(t)}
                  className={t === 0 ? 'stroke-border' : 'stroke-border/60'}
                  strokeDasharray={t === 0 ? undefined : '2 4'}
                />
                <text
                  x={PAD.left - 8}
                  y={y(t)}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-muted-foreground text-[11px] tabular-nums"
                >
                  {format(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = PAD.left + i * slot + (slot - barW) / 2
              const h = (d.value / max) * plotH
              return (
                <g key={d.date}>
                  <path
                    d={barPath(x, y(d.value), barW, h)}
                    className={hover == null || hover === i ? 'fill-primary' : 'fill-primary/35'}
                  />
                  {/* Taller, wider hit area than the bar. */}
                  <rect
                    x={PAD.left + i * slot}
                    y={PAD.top}
                    width={slot}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                  />
                  {i % labelEvery === 0 && (
                    <text
                      x={PAD.left + i * slot + slot / 2}
                      y={HEIGHT - 6}
                      textAnchor="middle"
                      className="fill-muted-foreground text-[11px]"
                    >
                      {formatDay(d.date)}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        )}
        {active && (
          <div
            className="pointer-events-none absolute z-10 grid -translate-x-1/2 gap-0.5 rounded-md border bg-popover px-2.5 py-1.5 text-xs shadow-md"
            style={{
              left: Math.min(
                Math.max(PAD.left + hover * slot + slot / 2, 60),
                Math.max(60, width - 60),
              ),
              top: Math.max(0, y(active.value) - 48),
            }}
          >
            <span className="text-muted-foreground">{formatDay(active.date)}</span>
            <span className="font-medium tabular-nums">
              {format(active.value)}{' '}
              <span className="font-normal text-muted-foreground">{label.toLowerCase()}</span>
            </span>
          </div>
        )}
      </div>
      {/* Hidden on a wrapper: a table can't be shrunk to 1px, so "sr-only" on the table
          itself left it full height (invisible) and made short pages scroll into empty space. */}
      <div className="sr-only">
        <table>
          <caption>
            {label} per {periodName[0].toLowerCase()}
          </caption>
          <thead>
            <tr>
              <th scope="col">{periodName[0]}</th>
              <th scope="col">{label}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.date}>
                <td>{formatDay(d.date)}</td>
                <td>{format(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
