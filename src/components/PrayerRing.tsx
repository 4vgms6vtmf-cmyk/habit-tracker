import { formatDuration } from '../lib/date'
import type { PrayerSlot } from '../lib/prayerTimes'
import type { PrayerKey } from '../lib/types'

const SIZE = 232
const R = 94
const STROKE = 9
const C = 2 * Math.PI * R
const SLOT_DEG = 360 / 5
const GAP_DEG = 13

export default function PrayerRing({
  slots,
  checked,
  nowMin,
  next,
}: {
  slots: PrayerSlot[]
  checked: Record<PrayerKey, boolean>
  nowMin: number
  next: { label: string; inMinutes: number; clock: string; tomorrow: boolean } | null
}) {
  const seg = ((SLOT_DEG - GAP_DEG) / 360) * C

  return (
    <div className="relative mx-auto" style={{ width: SIZE, height: SIZE }}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full" aria-hidden="true">
        <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
          {slots.map((slot, index) => {
            const done = checked[slot.key]
            const missed = !done && slot.minutes <= nowMin
            const color = done ? '#7CC0A0' : missed ? 'rgba(217,138,120,0.42)' : 'rgba(246,239,230,0.09)'
            return (
              <circle
                key={slot.key}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={R}
                fill="none"
                stroke={color}
                strokeWidth={done ? STROKE + 2.5 : STROKE}
                strokeLinecap="round"
                strokeDasharray={`${seg} ${C - seg}`}
                transform={`rotate(${SLOT_DEG * index + GAP_DEG / 2} ${SIZE / 2} ${SIZE / 2})`}
                style={{ transition: 'stroke 450ms ease, stroke-width 300ms ease' }}
              />
            )
          })}
        </g>
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {next ? (
          <>
            <span className="mb-1 text-[10px] text-muted">
              {next.tomorrow ? 'فاضل على فجر بكرة' : 'فاضل على'}
            </span>
            <span className="tabular font-display text-[36px] leading-none text-cream">
              {formatDuration(next.inMinutes)}
            </span>
            <span className="mt-2 text-[14px] font-medium text-gold">{next.label}</span>
            <span className="tabular mt-0.5 text-[11px] text-muted">{next.clock}</span>
          </>
        ) : (
          <span className="px-8 text-[12px] leading-6 text-muted">مواعيد الصلاة مش ظاهرة دلوقتي</span>
        )}
      </div>
    </div>
  )
}
