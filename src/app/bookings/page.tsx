import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { releaseExpiredHolds } from "@/lib/trips";
import { formatDateTime, formatMoney } from "@/lib/format";

export const dynamic = "force-dynamic";

const STATUS_STYLES: Record<string, string> = {
  CONFIRMED: "bg-emerald-50 text-emerald-700",
  HELD: "bg-amber-50 text-amber-700",
  CANCELLED: "bg-rose-50 text-rose-700",
  EXPIRED: "bg-slate-100 text-slate-600",
};

export default async function BookingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  await releaseExpiredHolds();

  const bookings = await prisma.booking.findMany({
    where: { userId: session.id },
    include: { seats: true, trip: { include: { route: true, bus: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-slate-900">My tickets</h1>

      {bookings.length === 0 && (
        <p className="card p-6 text-slate-600">
          You have no bookings yet.{" "}
          <Link className="font-semibold text-emerald-700" href="/search">
            Find a trip
          </Link>
          .
        </p>
      )}

      <div className="space-y-3">
        {bookings.map((booking) => (
          <Link
            key={booking.id}
            href={`/bookings/${booking.reference}`}
            className="card flex flex-col gap-3 p-5 transition hover:border-emerald-300 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className={`badge ${STATUS_STYLES[booking.status] ?? "bg-slate-100 text-slate-600"}`}>
                  {booking.status}
                </span>
                <span className="font-mono text-sm text-slate-500">{booking.reference}</span>
              </div>
              <h2 className="mt-2 text-lg font-semibold text-slate-900">
                {booking.trip.route.origin} → {booking.trip.route.destination}
              </h2>
              <p className="text-sm text-slate-600">
                {formatDateTime(booking.trip.departAt)} · seats{" "}
                {booking.seats.map((seat) => seat.seatNumber).join(", ") || "released"}
              </p>
            </div>
            <p className="text-xl font-bold text-emerald-700">{formatMoney(booking.totalAmount)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
