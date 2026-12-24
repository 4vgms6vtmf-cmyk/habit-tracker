export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export default function SaveBadge({ state }: { state: SaveState }) {
  if (state === 'idle') return null
  const map: Record<Exclude<SaveState, 'idle'>, { text: string; dot: string }> = {
    saving: { text: 'بيتحفظ', dot: 'bg-muted' },
    saved: { text: 'اتحفظ', dot: 'bg-mint' },
    error: { text: 'مش قادر يحفظ', dot: 'bg-rose' },
  }
  const item = map[state]
  return (
    <span className="flex items-center gap-1.5 text-[10px] text-muted">
      <span className={`h-1 w-1 rounded-full ${item.dot}`} />
      {item.text}
    </span>
  )
}
