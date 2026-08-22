import { prisma } from "@/lib/prisma";
import { buildSeatMap, type Seat, type SeatStatus } from "@/lib/seats";

export type SeatWithStatus = Seat & { status: SeatStatus };

export async function releaseExpiredHolds(tripId?: string): Promise<number> {
  const expired = await prisma.booking.findMany({
    where: { status: "HELD", holdExpiresAt: { lt: new Date() }, ...(tripId ? { tripId } : {}) },
    select: { id: true },
  });
  if (expired.length === 0) return 0;

  const ids = expired.map((booking) => booking.id);
  await prisma.$transaction([
    prisma.bookingSeat.deleteMany({ where: { bookingId: { in: ids } } }),
    prisma.booking.updateMany({ where: { id: { in: ids } }, data: { status: "EXPIRED" } }),
  ]);
  return ids.length;
}

export async function tripSeatMap(tripId: string): Promise<SeatWithStatus[]> {
  await releaseExpiredHolds(tripId);

  const trip = await prisma.trip.findUnique({ where: { id: tripId }, include: { bus: true } });
  if (!trip) return [];

  const taken = await prisma.bookingSeat.findMany({
    where: { tripId },
    include: { booking: { select: { status: true } } },
  });
  const statusBySeat = new Map<string, SeatStatus>();
  for (const seat of taken) {
    statusBySeat.set(seat.seatNumber, seat.booking.status === "CONFIRMED" ? "SOLD" : "HELD");
  }

  return buildSeatMap(trip.bus.seatRows, trip.bus.seatColumns).map((seat) => ({
    ...seat,
    status: statusBySeat.get(seat.number) ?? "AVAILABLE",
  }));
}

export async function availableSeatCount(tripId: string): Promise<number> {
  const seats = await tripSeatMap(tripId);
  return seats.filter((seat) => seat.status === "AVAILABLE").length;
}
