import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { createBookingSchema } from "@/lib/validation";
import { AppError, clientIp, errorResponse, json } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { bookingReference, holdExpiry } from "@/lib/booking";
import { releaseExpiredHolds } from "@/lib/trips";
import { audit } from "@/lib/audit";

export async function GET() {
  try {
    const user = await requireUser();
    await releaseExpiredHolds();

    const bookings = await prisma.booking.findMany({
      where: { userId: user.id },
      include: {
        seats: { include: { ticket: true } },
        trip: { include: { route: true, bus: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return json({ bookings });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    enforceRateLimit(`booking:${user.id}`, 20, 60_000);

    const body = createBookingSchema.parse(await request.json());
    const seatNumbers = body.seats.map((seat) => seat.seatNumber);
    if (new Set(seatNumbers).size !== seatNumbers.length) {
      throw new AppError("Duplicate seats in request", 422);
    }

    await releaseExpiredHolds(body.tripId);

    const trip = await prisma.trip.findUnique({ where: { id: body.tripId }, include: { bus: true } });
    if (!trip) throw new AppError("Trip not found", 404);
    if (trip.status === "CANCELLED" || trip.status === "COMPLETED") {
      throw new AppError("This trip is no longer open for booking", 409);
    }
    if (trip.departAt.getTime() < Date.now()) throw new AppError("This trip has already departed", 409);

    try {
      const booking = await prisma.booking.create({
        data: {
          reference: bookingReference(),
          userId: user.id,
          tripId: trip.id,
          status: "HELD",
          totalAmount: trip.fare * body.seats.length,
          holdExpiresAt: holdExpiry(),
          seats: {
            create: body.seats.map((seat) => ({
              tripId: trip.id,
              seatNumber: seat.seatNumber,
              passengerName: seat.passengerName,
            })),
          },
        },
        include: { seats: true },
      });

      await audit({
        actorId: user.id,
        action: "booking.hold",
        entity: "Booking",
        entityId: booking.id,
        metadata: { seats: seatNumbers },
        ip: clientIp(request),
      });

      return json({ booking }, 201);
    } catch (error) {
      // Unique (tripId, seatNumber) is the source of truth against double booking.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError("One or more of those seats were just taken. Pick different seats.", 409);
      }
      throw error;
    }
  } catch (error) {
    return errorResponse(error);
  }
}
