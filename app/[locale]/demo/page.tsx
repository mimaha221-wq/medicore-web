import Link from "next/link";

const stats = [
  { label: "Appointments Today", value: "24", note: "Sample data" },
  { label: "Awaiting Approval", value: "05", note: "Sample data" },
  { label: "Doctors Available", value: "08", note: "Sample data" },
  { label: "Open Handovers", value: "03", note: "Sample data" },
];

export default async function DemoPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-10">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-600">MEDICORE AI</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              Hospital Dashboard
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Public portfolio demonstration · Sample data only
            </p>
          </div>
          <span className="rounded-full bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-800">
            DEMO MODE · READ ONLY
          </span>
        </header>

        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((item) => (
            <article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-sm text-slate-500">{item.label}</p>
              <p className="mt-3 text-4xl font-bold text-slate-900">{item.value}</p>
              <p className="mt-3 text-xs text-slate-400">{item.note}</p>
            </article>
          ))}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">Demo Overview</h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            This is a sample MediCore AI receptionist dashboard for demonstration.
            No real patient information is displayed and no hospital operations
            can be performed from this page.
          </p>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-slate-400">MediCore AI · Portfolio Demo</p>
          <Link href={`/${locale}/sign-in`} className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">
            Staff Sign In
          </Link>
        </footer>
      </div>
    </main>
  );
}
