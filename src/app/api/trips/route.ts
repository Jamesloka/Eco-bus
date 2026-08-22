import { prisma } from "@/lib/prisma";
import { searchSchema } from "@/lib/validation";
import { errorResponse, json } from "@/lib/http";
import { availableSeatCount } from "@/lib/trips";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const query = searchSchema.parse({
      origin: url.searchParams.get("origin") ?? undefined,
      destination: url.searchParams.get("destination") ?? undefined,
      date: url.searchParams.get("date") ?? undefined,
    });

    const dayStart = query.date ? new Date(`${query.date}T00:00:00.000Z`) : new Date();
    const dayEnd = query.date
      ? new Date(`${query.date}T23:59:59.999Z`)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const trips = await prisma.trip.findMany({
      where: {
        departAt: { gte: dayStart, lte: dayEnd },
        status: { in: ["SCHEDULED", "BOARDING", "IN_TRANSIT"] },
        route: {
          active: true,
          ...(query.origin ? { origin: { contains: query.origin } } : {}),
          ...(query.destination ? { destination: { contains: query.destination } } : {}),
        },
      },
      include: { route: true, bus: true },
      orderBy: { departAt: "asc" },
      take: 50,
    });

    const results = await Promise.all(
      trips.map(async (trip) => ({
        id: trip.id,
        departAt: trip.departAt,
        arriveAt: trip.arriveAt,
        fare: trip.fare,
        status: trip.status,
        seatsAvailable: await availableSeatCount(trip.id),
        route: {
          code: trip.route.code,
          origin: trip.route.origin,
          destination: trip.route.destination,
          durationMin: trip.route.durationMin,
          distanceKm: trip.route.distanceKm,
        },
        bus: { plateNumber: trip.bus.plateNumber, model: trip.bus.model, amenities: trip.bus.amenities },
      })),
    );

    return json({ trips: results });
  } catch (error) {
    return errorResponse(error);
  }
}
