import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { loadSettings, saveSettings, type PomodoroSettings } from '../lib/pomodoro'
import { createCounter, deleteCounter, fetchCounters, fetchProfiles, updateProfile } from '../lib/db'
import type { Counter, Profile } from '../lib/types'
import Card from '../components/Card'
import Icon from '../components/Icon'
import { ADHAN_STORAGE_KEY, ADHAN_URL } from '../lib/audio'
import Section from '../components/Section'

const METHODS: { value: number; label: string }[] = [
  { value: 5, label: 'الهيئة المصرية العامة للمساحة' },
  { value: 4, label: 'أم القرى — مكة' },
  { value: 3, label: 'رابطة العالم الإسلامي' },
  { value: 2, label: 'الجمعية الإسلامية لأمريكا الشمالية' },
  { value: 1, label: 'جامعة العلوم الإسلامية — كراتشي' },
  { value: 8, label: 'منطقة الخليج' },
  { value: 13, label: 'ديانت — تركيا' },
]

export default function Settings() {
  const { user, signOut } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [partner, setPartner] = useState<Profile | null>(null)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [counters, setCounters] = useState<Counter[]>([])
  const [newLabel, setNewLabel] = useState('')
  const [newUnit, setNewUnit] = useState('')
  const [counterBusy, setCounterBusy] = useState(false)
  const [pomo, setPomo] = useState<PomodoroSettings>(() => loadSettings())
  const [pomoSaved, setPomoSaved] = useState(false)
  const [counterError, setCounterError] = useState<string | null>(null)
  const [placeQuery, setPlaceQuery] = useState('')
  const [places, setPlaces] = useState<
    { label: string; city: string; country: string; lat: number; lon: number }[]
  >([])
  const [locBusy, setLocBusy] = useState(false)
  const [locMsg, setLocMsg] = useState<string | null>(null)
  const [adhanOn, setAdhanOn] = useState(false)

  useEffect(() => {
    if (!user) return
    let alive = true
    fetchProfiles()
      .then((profiles) => {
        if (!alive) return
        const mine = profiles.find((p) => p.id === user.id)
        const other = profiles.find((p) => p.id !== user.id) ?? null
        setPartner(other)
        setProfile(
          mine ?? {
            id: user.id,
            display_name: '',
            city: 'Cairo',
            country: 'Egypt',
            method: 5,
            current_book: '',
            partner_id: null,
            lat: null,
            lon: null,
            place_label: null,
          },
        )
      })
      .catch(() => {
        if (alive) setStatus('error')
      })
    return () => {
      alive = false
    }
  }, [user])

  useEffect(() => {
    if (!user) return
    let alive = true
    fetchCounters()
      .then((list) => {
        if (alive) setCounters(list)
      })
      .catch(() => {
        /* the counters migration may not be applied yet */
      })
    return () => {
      alive = false
    }
  }, [user])

  async function addCounter() {
    if (!profile || !newLabel.trim()) return
    if (counters.length >= 6) {
      setCounterError('٦ عدادات كفاية للبداية.')
      return
    }
    setCounterBusy(true)
    setCounterError(null)
    try {
      await createCounter({
        user_id: profile.id,
        label: newLabel.trim(),
        unit: newUnit.trim() || null,
        step: 1,
        position: counters.length,
      })
      setNewLabel('')
      setNewUnit('')
      setCounters(await fetchCounters())
    } catch (err) {
      setCounterError(err instanceof Error ? err.message : 'مش قادر أضيف العداد')
    } finally {
      setCounterBusy(false)
    }
  }

  async function removeCounter(id: string) {
    setCounters((prev) => prev.filter((counter) => counter.id !== id))
    try {
      await deleteCounter(id)
    } catch {
      setCounters(await fetchCounters())
    }
  }

  useEffect(() => {
    setAdhanOn(window.localStorage.getItem(ADHAN_STORAGE_KEY) === '1')
  }, [])

  async function applyPlace(place: {
    city: string
    country: string
    lat: number
    lon: number
    label: string
  }) {
    if (!profile) return
    setProfile({
      ...profile,
      city: place.city,
      country: place.country,
      lat: place.lat,
      lon: place.lon,
      place_label: place.label,
    })
    try {
      await updateProfile(profile.id, {
        city: place.city,
        country: place.country,
        lat: place.lat,
        lon: place.lon,
        place_label: place.label,
      })
      setLocMsg('اتحفظ ✓')
    } catch {
      setLocMsg('مش قادر أحفظ الموقع')
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocMsg('المتصفح ده مش بيدعم تحديد الموقع')
      return
    }
    setLocBusy(true)
    setLocMsg(null)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords
        void (async () => {
          try {
            const res = await fetch(
              `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=ar`,
            )
            const data = (await res.json()) as {
              city?: string
              locality?: string
              principalSubdivision?: string
              countryName?: string
            }
            const city = data.city || data.locality || data.principalSubdivision || 'موقعي'
            const country = data.countryName || ''
            const label = [city, data.principalSubdivision, country].filter(Boolean).join('، ')
            await applyPlace({ city, country, lat: latitude, lon: longitude, label })
          } catch {
            await applyPlace({
              city: profile?.city || 'Cairo',
              country: profile?.country || 'Egypt',
              lat: latitude,
              lon: longitude,
              label: 'موقعي',
            })
          } finally {
            setLocBusy(false)
          }
        })()
      },
      () => {
        setLocBusy(false)
        setLocMsg('ماخدتش إذن الموقع. تقدر تكتب اسم المدينة تحت.')
      },
      { enableHighAccuracy: false, timeout: 10000 },
    )
  }

  async function searchCity() {
    const query = placeQuery.trim()
    if (!query) return
    setLocBusy(true)
    setLocMsg(null)
    setPlaces([])
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=ar&q=${encodeURIComponent(query)}`,
      )
      const data = (await res.json()) as {
        display_name: string
        lat: string
        lon: string
        address?: { city?: string; town?: string; state?: string; country?: string }
      }[]
      setPlaces(
        data.map((row) => ({
          label: row.display_name.split(',').slice(0, 3).join('، '),
          city: row.address?.city || row.address?.town || row.address?.state || query,
          country: row.address?.country || '',
          lat: Number(row.lat),
          lon: Number(row.lon),
        })),
      )
      if (data.length === 0) setLocMsg('مفيش نتايج، جرّب اسم تاني')
    } catch {
      setLocMsg('مش قادر أدوّر دلوقتي')
    } finally {
      setLocBusy(false)
    }
  }

  async function toggleAdhan() {
    const next = !adhanOn
    setAdhanOn(next)
    window.localStorage.setItem(ADHAN_STORAGE_KEY, next ? '1' : '0')
    if (next && 'Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission()
      } catch {
        /* ignore */
      }
    }
  }

  function testAdhan() {
    const audio = new Audio(ADHAN_URL)
    void audio.play().catch(() => setLocMsg('المتصفح منع التشغيل، جرّب تضغط تاني'))
  }

  async function save() {
    if (!profile) return
    setStatus('saving')
    try {
      await updateProfile(profile.id, {
        display_name: profile.display_name?.trim() || null,
        city: profile.city?.trim() || 'Cairo',
        country: profile.country?.trim() || 'Egypt',
        method: profile.method ?? 5,
        current_book: profile.current_book?.trim() || null,
      })
      setStatus('saved')
    } catch {
      setStatus('error')
    }
  }

  return (
    <div>
      <header className="mb-5 px-1 pt-1">
        <h1 className="font-display text-[27px] leading-none text-cream lg:text-[31px]">الإعدادات</h1>
        <p className="mt-2 text-[11px] text-muted">{user?.email}</p>
      </header>

      <div className="lg:columns-2 lg:gap-10 [&>section]:break-inside-avoid">
      {profile ? (
        <>
          <Section title="عنك">
            <Card className="space-y-3 p-4">
              <label className="block">
                <span className="mb-1.5 block text-[10.5px] text-muted">الاسم</span>
                <input
                  type="text"
                  value={profile.display_name ?? ''}
                  onChange={(e) => setProfile({ ...profile, display_name: e.target.value })}
                  className="field"
                  placeholder="اسمك اللي هيظهر لصاحبك"
                />
              </label>

              <div className="flex gap-2.5">
                <label className="block flex-1">
                  <span className="mb-1.5 block text-[10.5px] text-muted">المدينة</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={profile.city ?? ''}
                    onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                    className="field text-left"
                    placeholder="Cairo"
                  />
                </label>
                <label className="block flex-1">
                  <span className="mb-1.5 block text-[10.5px] text-muted">البلد</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={profile.country ?? ''}
                    onChange={(e) => setProfile({ ...profile, country: e.target.value })}
                    className="field text-left"
                    placeholder="Egypt"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-[10.5px] text-muted">حساب مواعيد الصلاة</span>
                <select
                  value={profile.method ?? 5}
                  onChange={(e) => setProfile({ ...profile, method: Number(e.target.value) })}
                  className="field"
                >
                  {METHODS.map((method) => (
                    <option key={method.value} value={method.value} className="bg-ink2">
                      {method.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[10.5px] text-muted">الكتاب الحالي</span>
                <input
                  type="text"
                  value={profile.current_book ?? ''}
                  onChange={(e) => setProfile({ ...profile, current_book: e.target.value })}
                  className="field"
                  placeholder="اسم الكتاب"
                />
              </label>

              <button
                type="button"
                onClick={() => void save()}
                disabled={status === 'saving'}
                className="w-full rounded-full bg-gold py-3 text-[13px] font-semibold text-ink transition active:scale-[0.99] disabled:opacity-60"
              >
                {status === 'saving' ? 'بيتحفظ…' : 'حفظ'}
              </button>
              {status === 'saved' ? <p className="text-[11px] text-mint">اتحفظ</p> : null}
              {status === 'error' ? <p className="text-[11px] text-rose">مش قادر يحفظ</p> : null}
            </Card>
          </Section>

          <Section title="الموقع">
            <Card className="p-4">
              <p className="text-[10.5px] text-muted">بنتحسب عليه مواعيد الصلاة</p>
              <p className="mt-1 text-[13px] text-cream">
                {profile.place_label || [profile.city, profile.country].filter(Boolean).join('، ')}
              </p>
              {typeof profile.lat === 'number' && typeof profile.lon === 'number' ? (
                <p dir="ltr" className="mt-0.5 text-left text-[10px] text-muted/70">
                  {profile.lat.toFixed(4)}, {profile.lon.toFixed(4)}
                </p>
              ) : null}

              <button
                type="button"
                onClick={useMyLocation}
                disabled={locBusy}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-line py-2.5 text-[12px] text-cream disabled:opacity-50"
              >
                <Icon name="pin" className="h-4 w-4" />
                {locBusy ? 'بيجيب الموقع…' : 'استخدم موقعي الحالي'}
              </button>

              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void searchCity()
                  }}
                  placeholder="أو دوّر على مدينة"
                  className="field flex-1"
                />
                <button
                  type="button"
                  onClick={() => void searchCity()}
                  className="rounded-2xl border border-line px-4 text-[11px] text-cream"
                >
                  دوّر
                </button>
              </div>

              {places.length > 0 ? (
                <div className="mt-2 divide-y divide-line rounded-2xl border border-line">
                  {places.map((place) => (
                    <button
                      key={`${place.lat},${place.lon}`}
                      type="button"
                      onClick={() => void applyPlace(place)}
                      className="block w-full px-3 py-2 text-right text-[11.5px] text-cream active:bg-white/[0.03]"
                    >
                      {place.label}
                    </button>
                  ))}
                </div>
              ) : null}

              {locMsg ? <p className="mt-2 text-[10.5px] text-muted">{locMsg}</p> : null}
            </Card>
          </Section>

          <Section title="الأذان">
            <Card className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[12.5px] text-cream">تشغيل الأذان وقت الصلاة</p>
                  <p className="mt-1 text-[10.5px] leading-5 text-muted">
                    بيشتغل والتطبيق مفتوح في تاب، ومعاه إشعار لو الإشعارات مسموحة. لما التطبيق يكون مقفول
                    خالص مفيش صوت — ده محتاج سيرفر يبعت push، وده مش معمول دلوقتي.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleAdhan()}
                  aria-pressed={adhanOn}
                  aria-label="تشغيل الأذان"
                  className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition-colors ${
                    adhanOn ? 'bg-gold' : 'bg-white/10'
                  }`}
                >
                  <span
                    className={`absolute top-1 h-5 w-5 rounded-full bg-ink transition-all ${
                      adhanOn ? 'right-6' : 'right-1'
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={testAdhan}
                className="mt-3 w-full rounded-full border border-line py-2 text-[11px] text-muted"
              >
                جرّب الصوت
              </button>

              {'Notification' in window && Notification.permission !== 'granted' ? (
                <button
                  type="button"
                  onClick={() => {
                    void Notification.requestPermission()
                  }}
                  className="mt-2 w-full rounded-full border border-line py-2 text-[11px] text-muted"
                >
                  اسمح بالإشعارات
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if ('Notification' in window && Notification.permission === 'granted') {
                      new Notification('إشعار تجريبي', { body: 'كده الإشعارات شغالة' })
                    }
                  }}
                  className="mt-2 w-full rounded-full border border-line py-2 text-[11px] text-muted"
                >
                  جرّب إشعار
                </button>
              )}

              <p className="mt-3 text-[10px] leading-5 text-muted/80">
                عايز تضيفه على الشاشة الرئيسية؟ من سفاري: زر المشاركة ← «إضافة إلى الشاشة الرئيسية».
                كده بيفتح زي تطبيق، والإشعارات بتشتغل أحسن.
              </p>
            </Card>
          </Section>

          <Section title="المؤقت">
            <Card className="space-y-3 p-4">
              <p className="text-[10.5px] leading-5 text-muted">
                بومودورو: جلسة تركيز وبعدها بريك. الدقايق اللي بتخلصها بتتحسب لوحدها في مذاكرة أو لعب.
              </p>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    ['work', 'تركيز (دقيقة)'],
                    ['break', 'بريك (دقيقة)'],
                    ['longBreak', 'بريك طويل (دقيقة)'],
                    ['longEvery', 'كل كام جلسة'],
                  ] as [keyof PomodoroSettings, string][]
                ).map(([key, label]) => (
                  <label key={key} className="block">
                    <span className="mb-1.5 block text-[10.5px] text-muted">{label}</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={180}
                      value={pomo[key] as number}
                      onChange={(e) => {
                        const value = Number(e.target.value)
                        setPomo((prev) => ({ ...prev, [key]: Number.isFinite(value) ? value : prev[key] }))
                        setPomoSaved(false)
                      }}
                      className="field tabular text-center"
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  const next: PomodoroSettings = {
                    work: Math.min(180, Math.max(1, Math.round(pomo.work) || 25)),
                    break: Math.min(60, Math.max(1, Math.round(pomo.break) || 5)),
                    longBreak: Math.min(120, Math.max(1, Math.round(pomo.longBreak) || 15)),
                    longEvery: Math.min(12, Math.max(1, Math.round(pomo.longEvery) || 4)),
                    sound: pomo.sound,
                  }
                  setPomo(next)
                  saveSettings(next)
                  setPomoSaved(true)
                }}
                className="w-full rounded-full border border-gold/40 bg-gold/[0.08] py-2.5 text-[12px] text-gold"
              >
                {pomoSaved ? 'اتحفظ ✓' : 'حفظ إعدادات المؤقت'}
              </button>
            </Card>
          </Section>

          <Section title="عداداتك">
            <Card className="p-4">
              {counters.length === 0 ? (
                <p className="text-[11.5px] leading-6 text-muted">
                  ضيف عداد لأي حاجة بتحب تعدّها كل يوم: صفحات، دقايق، تمارين، أذكار. بيرجع صفر كل يوم،
                  والقيم القديمة بتتحفظ في التاريخ.
                </p>
              ) : (
                <div className="mb-3 divide-y divide-line">
                  {counters.map((counter) => (
                    <div key={counter.id} className="flex items-center justify-between py-2.5">
                      <span className="text-[12.5px] text-cream">
                        {counter.label}
                        {counter.unit ? <span className="text-muted"> · {counter.unit}</span> : null}
                      </span>
                      <button
                        type="button"
                        onClick={() => void removeCounter(counter.id)}
                        aria-label={`امسح ${counter.label}`}
                        className="text-muted/40 active:text-rose"
                      >
                        <Icon name="trash" className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="اسم العداد"
                  className="field flex-1"
                />
                <input
                  type="text"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  placeholder="الوحدة"
                  className="field w-24"
                />
              </div>
              <button
                type="button"
                onClick={() => void addCounter()}
                disabled={counterBusy || !newLabel.trim()}
                className="mt-2 w-full rounded-full border border-line py-2.5 text-[12px] text-cream disabled:opacity-40"
              >
                {counterBusy ? 'بيضيف…' : 'ضيف عداد'}
              </button>
              {counterError ? <p className="mt-2 text-[11px] text-rose">{counterError}</p> : null}
            </Card>
          </Section>

          <Section title="الشريك">
            <Card className="flex items-center justify-between px-4 py-3.5">
              <span className="text-[12.5px] text-cream">
                {partner?.display_name?.trim() || (partner ? 'صاحبك' : 'لسه مفيش حد مربوط')}
              </span>
              <span className={`text-[10.5px] ${partner ? 'text-mint' : 'text-muted'}`}>
                {partner ? 'مربوط' : 'من صفحة «إحنا»'}
              </span>
            </Card>
          </Section>
        </>
      ) : (
        <p className="px-1 text-[12px] text-muted">بنحمل…</p>
      )}

      <Section title="الحساب">
        <button
          type="button"
          onClick={() => void signOut()}
          className="w-full rounded-full border border-line py-3 text-[13px] text-muted transition active:bg-white/[0.03]"
        >
          تسجيل خروج
        </button>
      </Section>

      </div>

      <p className="px-1 pb-2 text-[10.5px] leading-6 text-muted">
        بياناتكم محفوظة على Supabase، وكل واحد بيقدر يكتب بياناته هو بس. بعد ما تعملوا الحسابين اقفلوا
        التسجيل من لوحة Supabase.
      </p>
    </div>
  )
}
