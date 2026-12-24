export default function SetupNotice() {
  return (
    <div className="mx-auto min-h-screen w-full max-w-[430px] px-6 py-12">
      <h1 className="font-display text-[30px] leading-none text-cream">عادتنا</h1>
      <p className="mt-3 text-[12.5px] leading-6 text-muted">
        محتاجين نوصل الموقع بقاعدة البيانات الأول.
      </p>

      <div className="card mt-6 space-y-3 p-4 text-[12.5px] leading-7 text-cream/90">
        <p className="text-[10.5px] text-muted">الخطوات</p>
        <ol className="list-inside list-decimal space-y-1.5">
          <li>اعمل مشروع على supabase.com.</li>
          <li>شغّل ملف supabase/schema.sql من SQL Editor.</li>
          <li>
            من Project Settings → API خد <span dir="ltr">Project URL</span> و{' '}
            <span dir="ltr">anon public key</span>.
          </li>
          <li>
            حطهم في <span dir="ltr">.env.production</span>:
            <pre
              dir="ltr"
              className="mt-2 overflow-x-auto rounded-xl bg-ink3/80 p-3 text-left text-[11px] text-cream/80"
            >
{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...`}
            </pre>
          </li>
        </ol>
      </div>
    </div>
  )
}
