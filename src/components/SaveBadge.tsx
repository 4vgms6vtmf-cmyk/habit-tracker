export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export default function SaveBadge({ state }: { state: SaveState }) {
  if (state === 'idle') return null
  const map: Record<Exclude<SaveState, 'idle'>, { text: string; cls: string }> = {
    saving: { text: 'بيتحفظ…', cls: 'text-slate-400' },
    saved: { text: 'اتحفظ ✓', cls: 'text-emerald-400' },
    error: { text: 'مش قادر يحفظ', cls: 'text-rose-400' },
  }
  const item = map[state]
  return <span className={`text-[11px] ${item.cls}`}>{item.text}</span>
}
