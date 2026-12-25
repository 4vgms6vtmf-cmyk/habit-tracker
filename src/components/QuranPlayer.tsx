import { useEffect, useState } from 'react'
import Card from './Card'
import Icon from './Icon'
import {
  RECITER_STORAGE_KEY,
  fetchReciters,
  fetchSurahs,
  type Reciter,
  type Surah,
} from '../lib/audio'
import { usePlayer } from '../lib/player'

function pickReciter(list: Reciter[]): Reciter | null {
  if (list.length === 0) return null
  try {
    const saved = Number(localStorage.getItem(RECITER_STORAGE_KEY))
    const match = list.find((item) => item.id === saved)
    if (match) return match
  } catch {
    /* ignore */
  }
  return list.find((item) => item.name.includes('المنشاوي')) ?? list[0]
}

export default function QuranPlayer() {
  const { track, playing, error, select, play, toggle } = usePlayer()
  const [surahs, setSurahs] = useState<Surah[]>([])
  const [reciters, setReciters] = useState<Reciter[]>([])
  const [surah, setSurah] = useState(track?.surah ?? 1)
  const [reciterId, setReciterId] = useState<number | null>(track?.reciterId ?? null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    fetchSurahs()
      .then((list) => {
        if (alive) setSurahs(list)
      })
      .catch(() => {
        if (alive) setLoadError('مش قادر أجيب قايمة السور')
      })
    fetchReciters()
      .then((list) => {
        if (!alive) return
        setReciters(list)
        setReciterId((current) => current ?? pickReciter(list)?.id ?? null)
      })
      .catch(() => {
        if (alive) setLoadError('مش قادر أجيب قايمة القراء')
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!track) return
    setSurah(track.surah)
    setReciterId(track.reciterId)
  }, [track])

  const current = surahs.find((item) => item.number === surah)
  const active = reciters.find((item) => item.id === reciterId) ?? null
  const isCurrent = Boolean(track && track.surah === surah && track.reciterId === reciterId)

  function payloadFor(nextSurah: number, reciter: Reciter) {
    return {
      surah: nextSurah,
      surahName: surahs.find((item) => item.number === nextSurah)?.name ?? `سورة ${nextSurah}`,
      reciterId: reciter.id,
      reciterName: reciter.name,
      server: reciter.server,
    }
  }

  function onToggle() {
    if (!active) return
    const payload = payloadFor(surah, active)
    if (isCurrent) toggle()
    else play(payload)
  }

  return (
    <Card className="px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10.5px] text-muted">سماع</p>
          <p className="mt-0.5 truncate text-[13px] text-cream">سورة {current?.name ?? '…'}</p>
          <p className="truncate text-[10.5px] text-muted/80">{active?.name ?? 'بنحمّل القراء…'}</p>
        </div>
        <button
          type="button"
          onClick={onToggle}
          disabled={!active}
          aria-label={playing && isCurrent ? 'وقف' : 'شغّل'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-cream active:bg-white/[0.04] disabled:opacity-40"
        >
          <Icon
            name={playing && isCurrent ? 'pauseMedia' : 'playMedia'}
            className="h-4 w-4"
            strokeWidth={1.8}
          />
        </button>
      </div>

      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
        <select
          value={surah}
          onChange={(e) => {
            const value = Number(e.target.value)
            setSurah(value)
            if (active && track) select(payloadFor(value, active))
          }}
          aria-label="السورة"
          className="min-w-0 flex-1 rounded-xl border border-line bg-ink3/70 px-2 py-1.5 text-[11px] text-cream outline-none"
        >
          {(surahs.length ? surahs : [{ number: 1, name: 'الفاتحة' }]).map((item) => (
            <option key={item.number} value={item.number} className="bg-ink2">
              {item.number}. {item.name}
            </option>
          ))}
        </select>

        <select
          value={reciterId ?? ''}
          onChange={(e) => {
            const value = Number(e.target.value)
            const reciter = reciters.find((item) => item.id === value) ?? null
            setReciterId(value)
            try {
              localStorage.setItem(RECITER_STORAGE_KEY, String(value))
            } catch {
              /* ignore */
            }
            if (reciter && track) select(payloadFor(surah, reciter))
          }}
          aria-label="القارئ"
          className="min-w-0 flex-1 rounded-xl border border-line bg-ink3/70 px-2 py-1.5 text-[11px] text-cream outline-none sm:max-w-[190px]"
        >
          {reciters.length === 0 ? <option value="">بنحمّل القراء…</option> : null}
          {reciters.map((item) => (
            <option key={item.id} value={item.id} className="bg-ink2">
              {item.name}
            </option>
          ))}
        </select>
      </div>

      {loadError || error ? <p className="mt-2 text-[10.5px] text-rose">{loadError ?? error}</p> : null}
    </Card>
  )
}
