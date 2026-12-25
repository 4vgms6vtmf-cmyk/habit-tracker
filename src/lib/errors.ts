const INVITE_ERRORS: [string, string][] = [
  ['not_authenticated', 'لازم تسجّل دخول تاني.'],
  ['already_linked', 'إنت مربوط بصاحبك خلاص، مفيش دعوة جديدة.'],
  ['invite_generation_failed', 'مش قادر أولّد لينك دلوقتي، جرّب تاني.'],
  ['invalid_invite', 'اللينك مش صح أو خلص.'],
  ['invite_used', 'اللينك ده اتستخدم قبل كده.'],
  ['own_invite', 'ده لينكك إنت. ابعته لصاحبك.'],
  ['host_already_linked', 'صاحب الدعوة مربوط بشخص تاني.'],
  ['permission denied', 'مفيش صلاحية. جرّب تسجّل دخول تاني.'],
  ['does not exist', 'قاعدة البيانات لسه محتاجة تحديث.'],
  ['already_friends', 'إنت وهو أصحاب خلاص.'],
]

/** Arabic line for the user + the raw database text for diagnosis. */
export function inviteError(raw: string | null | undefined, fallback: string): {
  message: string
  detail: string
} {
  const text = (raw ?? '').toLowerCase()
  for (const [needle, message] of INVITE_ERRORS) {
    if (text.includes(needle)) return { message, detail: raw ?? '' }
  }
  return { message: fallback, detail: raw ?? '' }
}

export function withDetail(message: string, detail: string): Error {
  const error = new Error(message) as Error & { detail?: string }
  error.detail = detail
  return error
}

const SQL_NOTE: Record<number, string> = {
  3: 'محتاج تشغّل ملف SQL رقم ٣ في Supabase (003-counters-tasks-location.sql) وبعدها جرّب تاني.',
  4: 'محتاج تشغّل ملف SQL رقم ٤ في Supabase (004-challenges.sql) وبعدها جرّب تاني.',
  5: 'محتاج تشغّل ملف SQL رقم ٥ في Supabase (005-friendships.sql) وبعدها جرّب تاني.',
}

type DbLike = { code?: string; message?: string; details?: string; hint?: string }

function dbText(error: unknown): DbLike {
  if (!error) return {}
  if (typeof error === 'string') return { message: error }
  const e = error as DbLike & { error?: { message?: string } }
  return { code: e.code, message: e.message ?? e.error?.message ?? '', details: e.details, hint: e.hint }
}

/** True when the failure is "the database has not had the newest SQL file run yet". */
export function isMissingColumn(error: unknown, column?: string): boolean {
  const { code, message } = dbText(error)
  const text = `${message ?? ''}`.toLowerCase()
  if (column && text.includes(column.toLowerCase())) return true
  return (
    code === '42703' ||
    code === '42P01' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    text.includes('does not exist') ||
    text.includes('could not find')
  )
}

/** Arabic line for any database failure that reaches the screen, plus the raw text. */
export function dbError(error: unknown, hint: { fallback: string; sql?: 3 | 4 | 5 }): Error {
  const { code, message } = dbText(error)
  const text = `${message ?? ''}`.toLowerCase()
  const note = hint.sql ? SQL_NOTE[hint.sql] : 'قاعدة البيانات محتاجة تحديث من Supabase.'

  let arabic = hint.fallback
  if (isMissingColumn(error)) arabic = note
  else if (code === '42501' || text.includes('row-level security') || text.includes('permission denied'))
    arabic = hint.sql ? note : 'مفيش صلاحية على قاعدة البيانات. جرّب تسجّل دخول تاني.'
  else if (code === '23505' || text.includes('duplicate key')) arabic = 'الحاجة دي موجودة قبل كده.'
  else if (code === '23503') arabic = 'الحاجة اللي بتشاور عليها مش موجودة.'
  else if (code === '23514' || text.includes('violates check constraint')) arabic = 'القيمة دي مش مسموحة.'
  else if (code === 'PGRST301' || text.includes('jwt') || text.includes('not authenticated'))
    arabic = 'لازم تسجّل دخول تاني.'
  else if (text.includes('failed to fetch') || text.includes('networkerror'))
    arabic = 'مشكلة في النت، جرّب تاني.'

  const wrapped = withDetail(arabic, message ?? '')
  ;(wrapped as Error & { code?: string }).code = code
  return wrapped
}
