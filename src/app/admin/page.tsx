import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { hasAtLeast } from "@/lib/roles";
import { releaseExpiredHolds } from "@/lib/trips";
import { formatDateTime, formatMoney } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!hasAtLeast(session.role, "OPERATOR")) redirect("/");

  await releaseExpiredHolds();

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [busCount, activeTrips, revenue, confirmedToday, trips, recentBookings] = await Promise.all([
    prisma.bus.count({ where: { status: "ACTIVE" } }),
    prisma.trip.count({ where: { status: { in: ["BOARDING", "IN_TRANSIT"] } } }),
    prisma.booking.aggregate({ _sum: { totalAmount: true }, where: { status: "CONFIRMED", paidAt: { gte: startOfDay } } }),
    prisma.booking.count({ where: { status: "CONFIRMED", paidAt: { gte: startOfDay } } }),
    prisma.trip.findMany({
      include: { route: true, bus: true, _count: { select: { seats: true } } },
      orderBy: { departAt: "asc" },
      take: 12,
    }),
    prisma.booking.findMany({
      include: { user: { select: { name: true } }, trip: { include: { route: true } }, seats: true },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  const stats = [
    { label: "Active buses", value: String(busCount) },
    { label: "Trips running", value: String(activeTrips) },
    { label: "Tickets sold today", value: String(confirmedToday) },
    { label: "Revenue today", value: formatMoney(revenue._sum.totalAmount ?? 0) },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Operations</h1>
          <p className="text-slate-600">Fleet, departures and ticket validation.</p>
        </div>
        <div className="flex gap-2">
          <Link className="btn-secondary" href="/track">
            Live map
          </Link>
          <Link className="btn-primary" href="/admin/scan">
            Scan tickets
          </Link>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card p-5">
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </section>

      <section className="card overflow-x-auto p-5">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Upcoming departures</h2>
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="pb-2">Route</th>
              <th className="pb-2">Departs</th>
              <th className="pb-2">Bus</th>
              <th className="pb-2">Seats taken</th>
              <th className="pb-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {trips.map((trip) => (
              <tr key={trip.id}>
                <td className="py-2.5 font-medium text-slate-900">
                  {trip.route.origin} → {trip.route.destination}
                </td>
                <td className="py-2.5 text-slate-600">{formatDateTime(trip.departAt)}</td>
                <td className="py-2.5 text-slate-600">{trip.bus.plateNumber}</td>
                <td className="py-2.5 text-slate-600">
                  {trip._count.seats}/{trip.bus.seatRows * trip.bus.seatColumns}
                </td>
                <td className="py-2.5">
                  <span className="badge bg-emerald-50 text-emerald-700">{trip.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card p-5">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Latest bookings</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {recentBookings.map((booking) => (
            <li key={booking.id} className="flex items-center justify-between py-2.5">
              <span className="font-mono text-slate-500">{booking.reference}</span>
              <span className="text-slate-700">{booking.user.name}</span>
              <span className="text-slate-600">
                {booking.trip.route.origin} → {booking.trip.route.destination}
              </span>
              <span className="text-slate-600">{booking.seats.length} seat(s)</span>
              <span className="badge bg-slate-100 text-slate-700">{booking.status}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
