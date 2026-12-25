import { useEffect, useRef, useState } from 'react'
import Card from './Card'
import Icon from './Icon'
import {
  RECITER_STORAGE_KEY,
  fetchReciters,
  fetchSurahs,
  surahAudioUrl,
  type Reciter,
  type Surah,
} from '../lib/audio'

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
  const [surahs, setSurahs] = useState<Surah[]>([])
  const [reciters, setReciters] = useState<Reciter[]>([])
  const [surah, setSurah] = useState(1)
  const [reciter, setReciter] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    let alive = true
    fetchSurahs()
      .then((list) => {
        if (alive) setSurahs(list)
      })
      .catch(() => {
        if (alive) setError('مش قادر أجيب قايمة السور')
      })
    fetchReciters()
      .then((list) => {
        if (!alive) return
        setReciters(list)
        setReciter((current) => current ?? pickReciter(list)?.id ?? null)
      })
      .catch(() => {
        if (alive) setError('مش قادر أجيب قايمة القراء')
      })
    return () => {
      alive = false
    }
  }, [])

  const current = surahs.find((item) => item.number === surah)
  const active = reciters.find((item) => item.id === reciter) ?? null

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.pause()
    setPlaying(false)
    setError(null)
    if (active) audio.src = surahAudioUrl(active.server, surah)
    else audio.removeAttribute('src')
  }, [surah, active])

  async function toggle() {
    const audio = audioRef.current
    if (!audio || !active) return
    setError(null)
    if (playing) {
      audio.pause()
      setPlaying(false)
      return
    }
    try {
      if (!audio.src) audio.src = surahAudioUrl(active.server, surah)
      await audio.play()
      setPlaying(true)
    } catch {
      setError('المتصفح منع التشغيل، جرّب تضغط تاني')
      setPlaying(false)
    }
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
          onClick={() => void toggle()}
          disabled={!active}
          aria-label={playing ? 'وقف' : 'شغّل'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line text-cream active:bg-white/[0.04] disabled:opacity-40"
        >
          <Icon name={playing ? 'pauseMedia' : 'playMedia'} className="h-4 w-4" strokeWidth={1.8} />
        </button>
      </div>

      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
        <select
          value={surah}
          onChange={(e) => setSurah(Number(e.target.value))}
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
          value={reciter ?? ''}
          onChange={(e) => {
            const next = Number(e.target.value)
            setReciter(next)
            try {
              localStorage.setItem(RECITER_STORAGE_KEY, String(next))
            } catch {
              /* ignore */
            }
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

      {error ? <p className="mt-2 text-[10.5px] text-rose">{error}</p> : null}

      <audio
        ref={audioRef}
        onEnded={() => setPlaying(false)}
        onPause={() => setPlaying(false)}
        onError={() => {
          if (audioRef.current?.getAttribute('src')) setError('الملف مش راضي يحمّل')
        }}
        preload="none"
      />
    </Card>
  )
}
