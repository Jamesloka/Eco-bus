import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { hasAtLeast } from "@/lib/roles";
import { releaseExpiredHolds } from "@/lib/trips";
import { CheckoutPanel } from "@/components/checkout-panel";
import { formatDateTime, formatMoney, formatTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function BookingPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  await releaseExpiredHolds();

  const booking = await prisma.booking.findUnique({
    where: { reference },
    include: {
      seats: { include: { ticket: true } },
      trip: { include: { route: true, bus: true } },
    },
  });

  if (!booking || (booking.userId !== session.id && !hasAtLeast(session.role, "OPERATOR"))) notFound();

  const qrBySeat = new Map<string, string>();
  for (const seat of booking.seats) {
    if (seat.ticket) {
      qrBySeat.set(seat.id, await QRCode.toDataURL(seat.ticket.serial, { margin: 1, width: 220 }));
    }
  }

  return (
    <div className="space-y-6">
      <section className="card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-sm text-slate-500">{booking.reference}</p>
            <h1 className="mt-1 text-3xl font-bold text-slate-900">
              {booking.trip.route.origin} → {booking.trip.route.destination}
            </h1>
            <p className="mt-1 text-slate-600">
              {formatDateTime(booking.trip.departAt)} → {formatTime(booking.trip.arriveAt)} ·{" "}
              {booking.trip.bus.model} ({booking.trip.bus.plateNumber})
            </p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold text-emerald-700">{formatMoney(booking.totalAmount)}</p>
            <p className="text-sm text-slate-500">{booking.status}</p>
          </div>
        </div>

        <Link className="btn-secondary mt-5" href={`/track?tripId=${booking.trip.id}`}>
          Track this bus
        </Link>
      </section>

      {booking.status === "HELD" && (
        <CheckoutPanel reference={booking.reference} holdExpiresAt={booking.holdExpiresAt.toISOString()} />
      )}

      {(booking.status === "EXPIRED" || booking.status === "CANCELLED") && (
        <p className="card p-6 text-slate-600">
          This booking is {booking.status.toLowerCase()} and its seats were released.{" "}
          <Link className="font-semibold text-emerald-700" href={`/trips/${booking.tripId}`}>
            Choose seats again
          </Link>
          .
        </p>
      )}

      {booking.status === "CONFIRMED" && (
        <section className="grid gap-4 sm:grid-cols-2">
          {booking.seats.map((seat) => (
            <article key={seat.id} className="card flex items-center gap-4 p-5">
              {qrBySeat.get(seat.id) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrBySeat.get(seat.id)}
                  alt={`QR e-ticket for seat ${seat.seatNumber}`}
                  className="h-28 w-28 rounded-lg border border-slate-200"
                />
              )}
              <div>
                <p className="text-xs uppercase tracking-wide text-slate-500">Seat</p>
                <p className="text-2xl font-bold text-slate-900">{seat.seatNumber}</p>
                <p className="mt-1 text-sm text-slate-600">{seat.passengerName}</p>
                <p className="mt-2 text-xs font-semibold text-emerald-700">
                  {seat.ticket?.status === "USED" ? `Boarded ${formatTime(seat.ticket.scannedAt!)}` : "Valid for boarding"}
                </p>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
