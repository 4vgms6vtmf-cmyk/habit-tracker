import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { surahAudioUrl } from './audio'

export type Track = {
  surah: number
  surahName: string
  reciterId: number
  reciterName: string
  server: string
}

type PlayerState = {
  track: Track | null
  playing: boolean
  error: string | null
  /** choose a surah/reciter; keeps playing if something was playing */
  select: (track: Track) => void
  play: (track: Track) => void
  toggle: () => void
  close: () => void
}

const PlayerContext = createContext<PlayerState | null>(null)

const LAST_KEY = 'habit:quran-last'

/** the last surah survives a reload, so the mini player never starts from nothing */
function loadLast(): Track | null {
  try {
    const raw = window.localStorage.getItem(LAST_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Track
    if (!parsed || typeof parsed.surah !== 'number' || typeof parsed.server !== 'string') return null
    return parsed
  } catch {
    return null
  }
}

function saveLast(track: Track | null) {
  try {
    if (track) window.localStorage.setItem(LAST_KEY, JSON.stringify(track))
    else window.localStorage.removeItem(LAST_KEY)
  } catch {
    /* private mode: playing still works, it just forgets */
  }
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [track, setTrack] = useState<Track | null>(() => loadLast())
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    saveLast(track)
  }, [track])

  // after a reload the same surah is loaded and paused, one tap away
  useEffect(() => {
    const audio = audioRef.current
    const last = loadLast()
    if (!audio || !last) return
    const src = surahAudioUrl(last.server, last.surah)
    if (audio.getAttribute('src') !== src) audio.src = src
  }, [])

  const start = useCallback((next: Track) => {
    const audio = audioRef.current
    if (!audio) return
    const src = surahAudioUrl(next.server, next.surah)
    if (audio.getAttribute('src') !== src) audio.src = src
    setTrack(next)
    setError(null)
    void audio
      .play()
      .then(() => setPlaying(true))
      .catch(() => {
        setPlaying(false)
        setError('المتصفح منع التشغيل، اضغط تشغيل تاني')
      })
  }, [])

  const select = useCallback(
    (next: Track) => {
      const audio = audioRef.current
      if (!audio) return
      if (playing) {
        start(next)
        return
      }
      setError(null)
      setTrack(next)
      const src = surahAudioUrl(next.server, next.surah)
      if (audio.getAttribute('src') !== src) audio.src = src
    },
    [playing, start],
  )

  const toggle = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !track) return
    if (playing) {
      audio.pause()
      setPlaying(false)
      return
    }
    start(track)
  }, [playing, start, track])

  const close = useCallback(() => {
    const audio = audioRef.current
    if (audio) {
      audio.pause()
      audio.removeAttribute('src')
    }
    setPlaying(false)
    setTrack(null)
    setError(null)
  }, [])

  const value = useMemo<PlayerState>(
    () => ({ track, playing, error, select, play: start, toggle, close }),
    [track, playing, error, select, start, toggle, close],
  )

  return (
    <PlayerContext.Provider value={value}>
      {children}
      {/* one audio element for the whole app: it lives outside the routed screens,
          so navigating never stops the recitation */}
      <audio
        ref={audioRef}
        preload="none"
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => {
          if (audioRef.current?.getAttribute('src')) setError('الملف مش راضي يحمّل')
        }}
      />
    </PlayerContext.Provider>
  )
}

export function usePlayer(): PlayerState {
  const context = useContext(PlayerContext)
  if (!context) throw new Error('usePlayer outside PlayerProvider')
  return context
}
