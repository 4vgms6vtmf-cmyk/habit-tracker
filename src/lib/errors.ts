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
