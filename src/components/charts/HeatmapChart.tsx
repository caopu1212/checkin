import { useCallback, useEffect, useRef, useState } from 'react'
import { format } from 'date-fns'
import type { HeatmapWeek } from '../../lib/analysis'

const CELL = 12
const GAP = 3
const TOP = 30 // year row + month row above the grid
const ROW_LABELS = ['一', '', '三', '', '五', '', '']

function levelFor(count: number, max: number): number {
  if (count <= 0) return 0
  if (max <= 1) return 4
  const ratio = count / max
  if (ratio > 0.75) return 4
  if (ratio > 0.5) return 3
  if (ratio > 0.25) return 2
  return 1
}

// SVG rects are colored via `fill`; the HTML legend swatches below reuse the
// same opacities via `background` since `fill` isn't a CSS property outside SVG.
const LEVEL_FILL = [
  { fill: 'var(--viz-grid)', opacity: 1 },
  { fill: 'var(--viz-mid)', opacity: 0.3 },
  { fill: 'var(--viz-mid)', opacity: 0.55 },
  { fill: 'var(--viz-mid)', opacity: 0.8 },
  { fill: 'var(--viz-mid)', opacity: 1 },
]
const LEVEL_BG = LEVEL_FILL.map(({ fill, opacity }) => ({ background: fill, opacity }))

interface Props {
  weeks: HeatmapWeek[]
}

export function HeatmapChart({ weeks }: Props) {
  const [active, setActive] = useState<{ dateLabel: string; count: number } | null>(null)
  const max = Math.max(1, ...weeks.flatMap((w) => w.days.map((d) => d.count)))
  const colWidth = CELL + GAP
  const width = weeks.length * colWidth
  const scrollRef = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState<{ from: number; to: number }>({ from: 0, to: weeks.length - 1 })

  const weekCount = weeks.length
  const updateVisible = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const from = Math.max(0, Math.floor(el.scrollLeft / colWidth))
    const to = Math.min(weekCount - 1, Math.floor((el.scrollLeft + el.clientWidth - 1) / colWidth))
    setVisible((v) => (v.from === from && v.to === to ? v : { from, to }))
  }, [colWidth, weekCount])

  // The grid can span years; open on the most recent weeks rather than the oldest.
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = el.scrollWidth
    updateVisible()
  }, [updateVisible])

  // Year labels in the grid scroll out of view, so caption the visible span.
  const firstInRange = (wi: number) => weeks[wi]?.days.find((d) => d.inRange)?.date
  const lastInRange = (wi: number) => [...(weeks[wi]?.days ?? [])].reverse().find((d) => d.inRange)?.date
  const visibleFrom = firstInRange(visible.from)
  const visibleTo = lastInRange(visible.to)

  // Year label on the first column and on the week containing Jan 1.
  const yearLabels = weeks.map((week, wi) => {
    if (wi === 0) return String((week.days.find((d) => d.inRange) ?? week.days[6]).date.getFullYear())
    const jan1 = week.days.find((d) => d.date.getMonth() === 0 && d.date.getDate() === 1)
    return jan1 ? String(jan1.date.getFullYear()) : null
  })

  return (
    <div className="viz">
      {visibleFrom && visibleTo && (
        <p className="mb-1 text-xs text-neutral-500">
          当前显示：{format(visibleFrom, 'yyyy年M月')} – {format(visibleTo, 'yyyy年M月')}
          {visible.from > 0 && '，可左右滑动查看更早'}
        </p>
      )}
      <div className="flex gap-1">
        <div
          className="flex flex-col gap-[3px] text-[9px] leading-none text-[var(--viz-text-muted)]"
          style={{ width: 14, paddingTop: TOP }}
        >
          {ROW_LABELS.map((label, i) => (
            <span key={i} style={{ height: CELL }}>
              {label}
            </span>
          ))}
        </div>
        <div ref={scrollRef} onScroll={updateVisible} className="flex-1 overflow-x-auto">
          <svg width={width} height={TOP + 7 * CELL + 6 * GAP} role="img" aria-label="activity heatmap">
            {weeks.map((week, wi) => (
              <g key={wi}>
                {yearLabels[wi] && (
                  <>
                    <text x={wi * colWidth} y={10} fontSize={10} fontWeight={600} fill="var(--viz-text-muted)">
                      {yearLabels[wi]}
                    </text>
                    {wi > 0 && (
                      <line
                        x1={wi * colWidth - GAP / 2}
                        y1={TOP - 2}
                        x2={wi * colWidth - GAP / 2}
                        y2={TOP + 7 * CELL + 6 * GAP}
                        stroke="var(--viz-baseline)"
                        strokeWidth={1}
                      />
                    )}
                  </>
                )}
                {week.monthLabel && (
                  <text x={wi * colWidth} y={24} fontSize={9} fill="var(--viz-text-muted)">
                    {week.monthLabel}
                  </text>
                )}
                {week.days.map((day, di) => (
                  <rect
                    key={day.key}
                    x={wi * colWidth}
                    y={TOP + di * (CELL + GAP)}
                    width={CELL}
                    height={CELL}
                    rx={3}
                    style={{
                      ...LEVEL_FILL[levelFor(day.count, max)],
                      cursor: day.inRange ? 'pointer' : 'default',
                      visibility: day.inRange ? 'visible' : 'hidden',
                    }}
                    onClick={() =>
                      day.inRange &&
                      setActive({ dateLabel: format(day.date, 'yyyy-MM-dd'), count: day.count })
                    }
                  />
                ))}
              </g>
            ))}
          </svg>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-[var(--viz-text-muted)]">
        <span>少</span>
        {LEVEL_BG.map((style, i) => (
          <span key={i} className="h-2.5 w-2.5 rounded-sm" style={style} />
        ))}
        <span>多</span>
      </div>
      <p className="mt-1 h-4 text-xs text-neutral-500">
        {active ? `${active.dateLabel}：${active.count} 次` : ''}
      </p>
    </div>
  )
}
