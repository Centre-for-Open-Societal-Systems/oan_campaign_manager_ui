// The 14-day line chart from the Figma Home: SMS queued and delivered per day. Plain SVG.
import { date } from "@/lib/format"

const W = 600
const H = 180
const PAD = 24

export function DailyTrend({ days, queuedLabel, deliveredLabel, locale }: { days: { day: string; queued: number; delivered: number }[]; queuedLabel: string; deliveredLabel: string; locale: string }) {
  const max = Math.max(1, ...days.map(d => Math.max(d.queued, d.delivered)))
  const x = (i: number) => PAD + (days.length > 1 ? (i * (W - 2 * PAD)) / (days.length - 1) : (W - 2 * PAD) / 2)
  const y = (v: number) => H - PAD - (v / max) * (H - 2 * PAD)
  const line = (key: "queued" | "delivered") => days.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(" ")
  return (
    <figure>
      <div className="mb-2 flex justify-end gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-chart-3" />{queuedLabel}</span>
        <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-chart-1" />{deliveredLabel}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${queuedLabel} / ${deliveredLabel}`}>
        {[0.25, 0.5, 0.75].map(f => (
          <line key={f} x1={PAD} x2={W - PAD} y1={PAD + f * (H - 2 * PAD)} y2={PAD + f * (H - 2 * PAD)} stroke="var(--color-border)" />
        ))}
        {days.length > 0 && (
          <>
            <path d={line("queued")} fill="none" stroke="var(--color-chart-3)" strokeWidth={2} />
            <path d={line("delivered")} fill="none" stroke="var(--color-chart-1)" strokeWidth={2} />
          </>
        )}
        {days.map((d, i) =>
          i % Math.max(1, Math.ceil(days.length / 5)) === 0 ? (
            <text key={d.day} x={x(i)} y={H - 4} fontSize={10} textAnchor="middle" fill="var(--color-muted-foreground)">
              {date(d.day, locale).replace(/\s?\d{4}$/, "")}
            </text>
          ) : null,
        )}
      </svg>
    </figure>
  )
}
