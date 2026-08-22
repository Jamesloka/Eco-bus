import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { SeatPicker } from "@/components/seat-picker";
import { CURRENCY, formatDateTime, formatDuration, formatMoney, formatTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [trip, session] = await Promise.all([
    prisma.trip.findUnique({
      where: { id },
      include: { route: { include: { stops: { orderBy: { sequence: "asc" } } } }, bus: true },
    }),
    getSession(),
  ]);

  if (!trip) notFound();

  return (
    <div className="space-y-6">
      <section className="card p-6">
        <span className="badge bg-emerald-50 text-emerald-700">{trip.route.code}</span>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          {trip.route.origin} → {trip.route.destination}
        </h1>
        <p className="mt-1 text-slate-600">
          Departs {formatDateTime(trip.departAt)} · arrives {formatTime(trip.arriveAt)} ·{" "}
          {formatDuration(trip.route.durationMin)}
        </p>
        <p className="mt-1 text-sm text-slate-500">
          {trip.bus.model} ({trip.bus.plateNumber}) · {trip.bus.amenities} · {formatMoney(trip.fare)} per seat
        </p>

        <ol className="mt-4 flex flex-wrap gap-2 text-xs text-slate-600">
          {trip.route.stops.map((stop) => (
            <li key={stop.id} className="rounded-full bg-slate-100 px-3 py-1">
              {stop.name}
            </li>
          ))}
        </ol>
      </section>

      <SeatPicker
        tripId={trip.id}
        fare={trip.fare}
        currency={CURRENCY}
        isSignedIn={Boolean(session)}
        defaultPassengerName={session?.name ?? ""}
      />
    </div>
  );
}
