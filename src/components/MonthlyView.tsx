import { useMemo, useState } from 'react'
import { useCurrentDay } from '../hooks/useCurrentDay'
import { daysSinceFirst, groupByDay, monthStatsList, type MonthStats } from '../lib/stats'
import type { CheckIn } from '../lib/types'

interface Props {
  checkins: CheckIn[]
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-neutral-200 p-3 dark:border-neutral-800">
      <p className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">{value}</p>
      <p className="mt-0.5 text-[11px] text-neutral-500">{label}</p>
      {sub && <p className="mt-0.5 text-[10px] text-neutral-400">{sub}</p>}
    </div>
  )
}

function Delta({ label, current, other }: { label: string; current: MonthStats; other: MonthStats | undefined }) {
  if (!other) {
    return (
      <p className="text-xs text-neutral-400">
        {label}：没有数据
      </p>
    )
  }
  const diff = current.dailyAvg - other.dailyAvg
  const pct = other.dailyAvg > 0 ? Math.round((diff / other.dailyAvg) * 100) : null
  const color =
    Math.abs(diff) < 0.005
      ? 'text-neutral-500'
      : diff > 0
        ? 'text-green-600 dark:text-green-400'
        : 'text-red-600 dark:text-red-400'
  return (
    <p className="text-xs text-neutral-500">
      {label}（{other.label}）日均 {other.dailyAvg.toFixed(2)}，
      <span className={`font-medium ${color}`}>
        {diff > 0 ? '↑' : diff < 0 ? '↓' : '→'} {Math.abs(diff).toFixed(2)}
        {pct !== null && `（${pct > 0 ? '+' : ''}${pct}%）`}
      </span>
    </p>
  )
}

export function MonthlyView({ checkins }: Props) {
  const todayKey = useCurrentDay()
  const months = useMemo(() => {
    const today = new Date(`${todayKey}T00:00:00`)
    return monthStatsList(groupByDay(checkins), daysSinceFirst(checkins).firstDate, today)
  }, [checkins, todayKey])
  const [selectedKey, setSelectedKey] = useState<string | null>(null)

  if (months.length === 0) {
    return <p className="py-10 text-center text-sm text-neutral-400">还没有数据，打几次卡再来看吧</p>
  }

  const index = Math.max(0, selectedKey ? months.findIndex((m) => m.key === selectedKey) : months.length - 1)
  const m = months[index]
  const prevMonth = months[index - 1]
  const [year, month] = m.key.split('-')
  const sameMonthLastYear = months.find((x) => x.key === `${Number(year) - 1}-${month}`)
  const maxDailyAvg = Math.max(...months.map((x) => x.dailyAvg), 0.01)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => setSelectedKey(months[index - 1].key)}
          className="rounded-md px-3 py-1.5 text-lg text-neutral-500 hover:bg-neutral-100 disabled:opacity-30 dark:hover:bg-neutral-800"
          aria-label="上个月"
        >
          ‹
        </button>
        <div className="text-center">
          <p className="text-base font-medium text-neutral-900 dark:text-neutral-100">{m.label}</p>
          {m.inProgress && <p className="text-[11px] text-neutral-400">本月进行中，按已过去的 {m.daysCounted} 天计算</p>}
        </div>
        <button
          type="button"
          disabled={index === months.length - 1}
          onClick={() => setSelectedKey(months[index + 1].key)}
          className="rounded-md px-3 py-1.5 text-lg text-neutral-500 hover:bg-neutral-100 disabled:opacity-30 dark:hover:bg-neutral-800"
          aria-label="下个月"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Stat label="日均打卡（次/天）" value={m.dailyAvg.toFixed(2)} sub={`${m.count} 次 ÷ ${m.daysCounted} 天`} />
        <Stat label="打卡次数" value={String(m.count)} />
        <Stat
          label="打卡天数"
          value={`${m.activeDays} 天`}
          sub={`占 ${Math.round(m.activeRatio * 100)}%`}
        />
        <Stat label="打卡日平均（次/打卡日）" value={m.activeDays > 0 ? m.perActiveDay.toFixed(2) : '-'} />
        <Stat label="本月最长连续" value={`${m.longestStreak} 天`} />
        <Stat
          label="单日最多"
          value={m.bestDay ? `${m.bestDay.count} 次` : '-'}
          sub={m.bestDay ? `${Number(m.bestDay.key.slice(5, 7))}月${Number(m.bestDay.key.slice(8))}日` : undefined}
        />
      </div>

      <div className="space-y-1 rounded-xl border border-neutral-200 p-3 dark:border-neutral-800">
        <Delta label="比上个月" current={m} other={prevMonth} />
        <Delta label="比去年同月" current={m} other={sameMonthLastYear} />
        <p className="pt-1 text-[10px] text-neutral-400">用日均比较，不受每月天数不同、本月没过完的影响。</p>
      </div>

      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800">
        <div className="grid grid-cols-[5.5rem_3rem_3rem_1fr] gap-2 border-b border-neutral-200 px-3 py-2 text-[11px] text-neutral-400 dark:border-neutral-800">
          <span>月份</span>
          <span className="text-right">次数</span>
          <span className="text-right">天数</span>
          <span>日均</span>
        </div>
        <ul>
          {[...months].reverse().map((row) => {
            const selected = row.key === m.key
            return (
              <li key={row.key}>
                <button
                  type="button"
                  onClick={() => setSelectedKey(row.key)}
                  className={[
                    'grid w-full grid-cols-[5.5rem_3rem_3rem_1fr] items-center gap-2 px-3 py-2 text-left text-xs tabular-nums',
                    selected
                      ? 'bg-violet-50 font-medium text-violet-800 dark:bg-violet-950 dark:text-violet-300'
                      : 'text-neutral-700 hover:bg-neutral-50 dark:text-neutral-300 dark:hover:bg-neutral-900',
                  ].join(' ')}
                >
                  <span>
                    {row.label}
                    {row.inProgress && <span className="text-neutral-400">*</span>}
                  </span>
                  <span className="text-right">{row.count}</span>
                  <span className="text-right">{row.activeDays}</span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-1.5 rounded-full bg-violet-500 dark:bg-violet-600"
                      style={{ width: `${(row.dailyAvg / maxDailyAvg) * 100}%`, maxWidth: 'calc(100% - 2.5rem)', minWidth: row.dailyAvg > 0 ? 2 : 0 }}
                    />
                    <span>{row.dailyAvg.toFixed(2)}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        <p className="border-t border-neutral-200 px-3 py-2 text-[10px] text-neutral-400 dark:border-neutral-800">
          * 本月进行中。点某一行可在上方查看该月详情。
        </p>
      </div>
    </div>
  )
}
