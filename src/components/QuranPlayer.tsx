import { useEffect, useRef, useState } from 'react'
import Card from './Card'
import Icon from './Icon'
import { RECITERS, fetchSurahs, surahAudioUrl } from '../lib/audio'
import type { Surah } from '../lib/audio'

export default function QuranPlayer() {
  const [surahs, setSurahs] = useState<Surah[]>([])
  const [surah, setSurah] = useState(1)
  const [reciter, setReciter] = useState(RECITERS[0].id)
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
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.pause()
    setPlaying(false)
    audio.src = surahAudioUrl(reciter, surah)
  }, [surah, reciter])

  async function toggle() {
    const audio = audioRef.current
    if (!audio) return
    setError(null)
    if (playing) {
      audio.pause()
      setPlaying(false)
      return
    }
    try {
      if (!audio.src) audio.src = surahAudioUrl(reciter, surah)
      await audio.play()
      setPlaying(true)
    } catch {
      setError('المتصفح منع التشغيل، جرّب تضغط تاني')
      setPlaying(false)
    }
  }

  const current = surahs.find((s) => s.number === surah)

  return (
    <Card className="px-4 py-3">
      <div className="flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-[10.5px] text-muted">سماع</p>
          <p className="mt-0.5 truncate text-[13px] text-cream">
            سورة {current?.name ?? '…'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void toggle()}
          aria-label={playing ? 'وقف' : 'شغّل'}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-cream active:bg-white/[0.04]"
        >
          <Icon name={playing ? 'pauseMedia' : 'playMedia'} className="h-4 w-4" strokeWidth={1.8} />
        </button>
      </div>

      <div className="mt-2.5 flex gap-2">
        <select
          value={surah}
          onChange={(e) => setSurah(Number(e.target.value))}
          aria-label="السورة"
          className="flex-1 rounded-xl border border-line bg-ink3/70 px-2 py-1.5 text-[11px] text-cream outline-none"
        >
          {(surahs.length ? surahs : [{ number: 1, name: 'الفاتحة' }]).map((item) => (
            <option key={item.number} value={item.number} className="bg-ink2">
              {item.number}. {item.name}
            </option>
          ))}
        </select>

        <select
          value={reciter}
          onChange={(e) => setReciter(e.target.value)}
          aria-label="القارئ"
          className="w-28 rounded-xl border border-line bg-ink3/70 px-2 py-1.5 text-[11px] text-cream outline-none"
        >
          {RECITERS.map((item) => (
            <option key={item.id} value={item.id} className="bg-ink2">
              {item.label}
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
          if (audioRef.current?.src) setError('الملف مش راضي يحمّل')
        }}
        preload="none"
      />
    </Card>
  )
}
