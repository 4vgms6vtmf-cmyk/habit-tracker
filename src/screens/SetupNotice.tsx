export default function SetupNotice() {
  return (
    <div className="mx-auto min-h-screen max-w-md px-5 py-10">
      <h1 className="mb-2 text-2xl font-bold text-slate-50">عادتنا</h1>
      <p className="mb-6 text-sm text-slate-400">محتاجين نوصل الموقع بقاعدة البيانات الأول.</p>

      <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm leading-7 text-slate-300">
        <p className="font-semibold text-slate-100">الخطوات:</p>
        <ol className="list-inside list-decimal space-y-2">
          <li>
            اعمل حساب ومشروع على <span className="text-emerald-400">supabase.com</span>.
          </li>
          <li>من SQL Editor شغّل ملف supabase/schema.sql.</li>
          <li>
            من Project Settings → API خد <code className="text-emerald-400">Project URL</code> و{' '}
            <code className="text-emerald-400">anon public key</code>.
          </li>
          <li>
            حطهم في المتغيرات دي:
            <pre className="mt-2 overflow-x-auto rounded-xl bg-slate-900/80 p-3 text-left text-[12px] text-slate-200" dir="ltr">
{`VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...`}
            </pre>
          </li>
        </ol>
        <p className="text-[12px] text-slate-400">
          على GitHub: Settings → Secrets and variables → Actions → Variables، ضيف نفس المتغيرين، وبعدها
          شغّل الـ workflow تاني.
        </p>
      </div>
    </div>
  )
}
