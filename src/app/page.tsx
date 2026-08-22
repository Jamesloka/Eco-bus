import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { SearchForm } from "@/components/search-form";

export default async function HomePage() {
  const routes = await prisma.route.findMany({ where: { active: true }, orderBy: { origin: "asc" } });
  const origins = [...new Set(routes.map((route) => route.origin))];
  const destinations = [...new Set(routes.map((route) => route.destination))];

  return (
    <div className="space-y-12">
      <section className="card overflow-hidden">
        <div className="bg-gradient-to-br from-emerald-600 to-emerald-800 px-6 py-12 text-white sm:px-10">
          <p className="text-sm font-semibold uppercase tracking-widest text-emerald-100">ECO Bus Company</p>
          <h1 className="mt-3 max-w-2xl text-4xl font-bold leading-tight sm:text-5xl">
            Book your seat, pay securely, and watch your bus arrive in real time.
          </h1>
          <p className="mt-4 max-w-xl text-emerald-50">
            Reserve a specific seat on any ECO Bus route, receive a scannable e-ticket instantly, and follow the
            live GPS position of your bus on the way to the station.
          </p>
        </div>

        <div className="px-6 py-6 sm:px-10">
          <SearchForm origins={origins} destinations={destinations} />
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: "Pick the exact seat",
            body: "Live seat map per bus. Seats are held for 10 minutes while you pay, so nobody double-books.",
          },
          {
            title: "Secure e-tickets",
            body: "Each passenger gets a QR e-ticket that can only be scanned once by an ECO Bus conductor.",
          },
          {
            title: "Real-time tracking",
            body: "On-bus GPS devices report position and speed, giving you live location and arrival estimates.",
          },
        ].map((feature) => (
          <div key={feature.title} className="card p-6">
            <h2 className="text-lg font-semibold text-slate-900">{feature.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{feature.body}</p>
          </div>
        ))}
      </section>

      <section className="card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">Already travelling?</h2>
          <p className="text-sm text-slate-600">Follow every ECO Bus currently on the road.</p>
        </div>
        <Link className="btn-primary" href="/track">
          Open live map
        </Link>
      </section>
    </div>
  );
}
