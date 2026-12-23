import Link from "next/link";

const stats = [
  { label: "Appointments Today", value: "24", note: "Sample data" },
  { label: "Awaiting Approval", value: "05", note: "Sample data" },
  { label: "Doctors Available", value: "08", note: "Sample data" },
  { label: "Open Handovers", value: "03", note: "Sample data" },
];

const doctors = [
  { name: "Dr. Ahmed Khan", department: "Cardiology", status: "Available" },
  { name: "Dr. Sara Ali", department: "Pediatrics", status: "Available" },
  { name: "Dr. Usman Malik", department: "Neurology", status: "In consultation" },
  { name: "Dr. Ayesha Noor", department: "Dermatology", status: "Available" },
];

const appointments = [
  { id: "APT-1001", patient: "Sample Patient A", doctor: "Dr. Ahmed Khan", time: "09:30 AM", status: "Confirmed" },
  { id: "APT-1002", patient: "Sample Patient B", doctor: "Dr. Sara Ali", time: "10:15 AM", status: "Pending" },
  { id: "APT-1003", patient: "Sample Patient C", doctor: "Dr. Usman Malik", time: "11:00 AM", status: "Confirmed" },
  { id: "APT-1004", patient: "Sample Patient D", doctor: "Dr. Ayesha Noor", time: "12:30 PM", status: "Pending" },
];

const patients = [
  { id: "PAT-001", name: "Sample Patient A", visit: "General Checkup" },
  { id: "PAT-002", name: "Sample Patient B", visit: "Follow-up" },
  { id: "PAT-003", name: "Sample Patient C", visit: "Consultation" },
];

const handovers = [
  { title: "Appointment assistance", team: "Front Desk", status: "Open" },
  { title: "Schedule confirmation", team: "Reception", status: "In progress" },
  { title: "General inquiry", team: "Support Staff", status: "Open" },
];

const reports = [
  { title: "Daily Appointments", value: "24", detail: "Sample report" },
  { title: "Doctor Availability", value: "08", detail: "Sample report" },
  { title: "Pending Approvals", value: "05", detail: "Sample report" },
];

const navItems = [
  ["Overview", "overview"],
  ["Doctors", "doctors"],
  ["Appointments", "appointments"],
  ["Patients", "patients"],
  ["Handovers", "handovers"],
  ["Reports", "reports"],
  ["WhatsApp", "whatsapp"],
  ["Settings", "settings"],
];

export default async function DemoPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return (
    <main className="min-h-screen bg-slate-100 text-slate-800">
      <div className="mx-auto max-w-[1500px] p-4 md:p-8">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-6 shadow-sm">
          <div>
            <p className="text-sm font-bold tracking-widest text-blue-600">MEDICORE AI</p>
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

        <div className="grid gap-6 lg:grid-cols-[230px_1fr]">
          <aside className="h-fit rounded-2xl bg-[#0A1A3A] p-5 text-white">
            <h2 className="mb-5 text-lg font-bold">Navigation</h2>
            <nav className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {navItems.map(([label, id]) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className="rounded-xl px-4 py-3 text-sm font-medium text-slate-200 transition hover:bg-blue-700 hover:text-white"
                >
                  {label}
                </a>
              ))}
            </nav>
            <p className="mt-6 rounded-xl bg-blue-950 p-3 text-xs leading-5 text-blue-200">
              Portfolio demo only. All information is fictional.
            </p>
          </aside>

          <div className="min-w-0 space-y-7">
            <section id="overview" className="scroll-mt-6">
              <div className="mb-5">
                <h2 className="text-2xl font-bold text-slate-900">Overview</h2>
                <p className="mt-1 text-sm text-slate-500">Hospital receptionist dashboard summary</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {stats.map((item) => (
                  <article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <p className="text-sm text-slate-500">{item.label}</p>
                    <p className="mt-3 text-4xl font-bold text-blue-700">{item.value}</p>
                    <p className="mt-3 text-xs text-slate-400">{item.note}</p>
                  </article>
                ))}
              </div>
            </section>

            <section id="doctors" className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900">Doctors</h2>
              <p className="mb-5 mt-1 text-sm text-slate-500">Sample doctor directory</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {doctors.map((doctor) => (
                  <article key={doctor.name} className="rounded-xl border border-slate-200 p-4">
                    <h3 className="font-semibold text-slate-900">{doctor.name}</h3>
                    <p className="mt-1 text-sm text-slate-500">{doctor.department}</p>
                    <span className="mt-3 inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                      {doctor.status}
                    </span>
                  </article>
                ))}
              </div>
            </section>

            <section id="appointments" className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900">Appointments</h2>
              <p className="mb-5 mt-1 text-sm text-slate-500">Sample appointment schedule</p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="p-3">ID</th>
                      <th className="p-3">Patient</th>
                      <th className="p-3">Doctor</th>
                      <th className="p-3">Time</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appointments.map((item) => (
                      <tr key={item.id} className="border-t border-slate-100">
                        <td className="p-3">{item.id}</td>
                        <td className="p-3">{item.patient}</td>
                        <td className="p-3">{item.doctor}</td>
                        <td className="p-3">{item.time}</td>
                        <td className="p-3">{item.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section id="patients" className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900">Patients</h2>
              <p className="mb-5 mt-1 text-sm text-slate-500">Fictional patient records for demonstration</p>
              <div className="space-y-3">
                {patients.map((patient) => (
                  <div key={patient.id} className="flex flex-wrap justify-between gap-2 rounded-xl border border-slate-100 p-4">
                    <div>
                      <p className="font-semibold">{patient.name}</p>
                      <p className="text-xs text-slate-500">{patient.id}</p>
                    </div>
                    <span className="text-sm text-slate-600">{patient.visit}</span>
                  </div>
                ))}
              </div>
            </section>

            <section id="handovers" className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900">Handovers</h2>
              <p className="mb-5 mt-1 text-sm text-slate-500">Sample staff handover queue</p>
              <div className="space-y-3">
                {handovers.map((item) => (
                  <article key={item.title} className="flex flex-wrap justify-between gap-3 rounded-xl border border-slate-100 p-4">
                    <div>
                      <p className="font-semibold">{item.title}</p>
                      <p className="mt-1 text-xs text-slate-500">{item.team}</p>
                    </div>
                    <span className="h-fit rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">{item.status}</span>
                  </article>
                ))}
              </div>
            </section>

            <section id="reports" className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900">Reports</h2>
              <p className="mb-5 mt-1 text-sm text-slate-500">Illustrative dashboard reports</p>
              <div className="grid gap-4 sm:grid-cols-3">
                {reports.map((report) => (
                  <article key={report.title} className="rounded-xl bg-slate-50 p-5">
                    <p className="text-sm text-slate-500">{report.title}</p>
                    <p className="mt-2 text-3xl font-bold text-blue-700">{report.value}</p>
                    <p className="mt-2 text-xs text-slate-400">{report.detail}</p>
                  </article>
                ))}
              </div>
            </section>

            <section id="whatsapp" className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900">WhatsApp</h2>
              <p className="mt-2 text-sm text-slate-600">
                WhatsApp integration preview. Real messages are disabled in this public demonstration.
              </p>
              <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                Sample status: Integration preview · No messages sent
              </div>
            </section>

            <section id="settings" className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900">Settings</h2>
              <p className="mt-2 text-sm text-slate-600">
                Configuration preview for hospital preferences, staff access and notifications.
              </p>
              <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                Settings are displayed for presentation only. Changes are not saved.
              </div>
            </section>

            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
              <h2 className="font-bold text-amber-900">Demo Overview · Read Only</h2>
              <p className="mt-2 text-sm leading-6 text-amber-800">
                This is a sample MediCore AI receptionist dashboard for demonstration.
                No real patient information is displayed and no hospital operations
                can be performed from this page.
              </p>
            </section>

            <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 py-5">
              <p className="text-xs text-slate-400">MediCore AI · Portfolio Demo</p>
              <Link href={`/${locale}/sign-in`} className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">
                Staff Sign In
              </Link>
            </footer>
          </div>
        </div>
      </div>
    </main>
  );
}
