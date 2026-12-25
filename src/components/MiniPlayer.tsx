import Icon from './Icon'
import { usePlayer } from '../lib/player'

export default function MiniPlayer() {
  const { track, playing, toggle, close, error } = usePlayer()
  if (!track) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[80px] z-40 px-4 lg:inset-x-auto lg:bottom-8 lg:start-8 lg:w-[148px] lg:px-0">
      <div className="pointer-events-auto mx-auto flex max-w-[430px] items-center gap-2.5 rounded-[20px] border border-line bg-ink2/95 px-3 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.35)] backdrop-blur-xl lg:mx-0 lg:flex-col lg:items-stretch lg:gap-1.5 lg:rounded-[22px] lg:px-2.5 lg:py-3">
        <div className="min-w-0 flex-1 lg:flex-none">
          <p className="truncate text-[11px] text-cream lg:text-[11.5px]">سورة {track.surahName}</p>
          <p className="truncate text-[9.5px] text-muted">{track.reciterName}</p>
          {error ? <p className="truncate text-[9px] text-rose lg:hidden">{error}</p> : null}
        </div>
        <div className="flex items-center gap-1.5 lg:justify-between">
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? 'وقف' : 'شغّل'}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-gold/12 text-gold"
          >
            <Icon name={playing ? 'pauseMedia' : 'playMedia'} className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={close}
            aria-label="اقفل المشغل"
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted/60"
          >
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
