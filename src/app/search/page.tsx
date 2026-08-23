import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { SearchForm } from "@/components/search-form";
import { availableSeatCount } from "@/lib/trips";
import { formatDateTime, formatDuration, formatMoney, formatTime } from "@/lib/format";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ origin?: string; destination?: string; date?: string }>;

function departureWindow(date?: string) {
  if (date) {
    return { dayStart: new Date(`${date}T00:00:00.000Z`), dayEnd: new Date(`${date}T23:59:59.999Z`) };
  }

  const now = Date.now();
  return { dayStart: new Date(now), dayEnd: new Date(now + 14 * 24 * 60 * 60 * 1000) };
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const routes = await prisma.route.findMany({ where: { active: true } });
  const origins = [...new Set(routes.map((route) => route.origin))];
  const destinations = [...new Set(routes.map((route) => route.destination))];

  const { dayStart, dayEnd } = departureWindow(params.date);

  const trips = await prisma.trip.findMany({
    where: {
      departAt: { gte: dayStart, lte: dayEnd },
      status: { in: ["SCHEDULED", "BOARDING"] },
      route: {
        active: true,
        ...(params.origin ? { origin: params.origin } : {}),
        ...(params.destination ? { destination: params.destination } : {}),
      },
    },
    include: { route: true, bus: true },
    orderBy: { departAt: "asc" },
    take: 40,
  });

  const withSeats = await Promise.all(
    trips.map(async (trip) => ({ trip, seatsLeft: await availableSeatCount(trip.id) })),
  );

  return (
    <div className="space-y-8">
      <section className="card p-6">
        <h1 className="mb-4 text-2xl font-bold text-slate-900">Find your trip</h1>
        <SearchForm origins={origins} destinations={destinations} defaults={params} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          {withSeats.length} departure{withSeats.length === 1 ? "" : "s"} found
        </h2>

        {withSeats.length === 0 && (
          <p className="card p-6 text-slate-600">
            No departures match that search. Try another date or a different route.
          </p>
        )}

        {withSeats.map(({ trip, seatsLeft }) => (
          <article key={trip.id} className="card flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="badge bg-emerald-50 text-emerald-700">{trip.route.code}</span>
                <span className="text-sm text-slate-500">{trip.bus.model} · {trip.bus.plateNumber}</span>
              </div>
              <h3 className="mt-2 text-xl font-semibold text-slate-900">
                {trip.route.origin} → {trip.route.destination}
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {formatDateTime(trip.departAt)} → {formatTime(trip.arriveAt)} ·{" "}
                {formatDuration(trip.route.durationMin)} · {trip.route.distanceKm} km
              </p>
              {trip.bus.amenities && (
                <p className="mt-1 text-xs text-slate-500">{trip.bus.amenities}</p>
              )}
            </div>

            <div className="flex items-center gap-6">
              <div className="text-right">
                <p className="text-2xl font-bold text-emerald-700">{formatMoney(trip.fare)}</p>
                <p className={seatsLeft > 0 ? "text-xs text-slate-500" : "text-xs font-semibold text-rose-600"}>
                  {seatsLeft > 0 ? `${seatsLeft} seats left` : "Fully booked"}
                </p>
              </div>
              <Link
                href={`/trips/${trip.id}`}
                className={seatsLeft > 0 ? "btn-primary" : "btn-secondary pointer-events-none opacity-50"}
                aria-disabled={seatsLeft === 0}
              >
                Select seats
              </Link>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
