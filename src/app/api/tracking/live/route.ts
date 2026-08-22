import { prisma } from "@/lib/prisma";
import { errorResponse, json } from "@/lib/http";
import { etaMinutes, haversineKm } from "@/lib/geo";

const STALE_AFTER_MS = 5 * 60 * 1000;

export const dynamic = "force-dynamic";

/** Latest known position for every bus, plus distance/ETA to the destination of its active trip. */
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const tripId = url.searchParams.get("tripId");

    const buses = await prisma.bus.findMany({
      where: { status: "ACTIVE" },
      include: {
        pings: { orderBy: { recordedAt: "desc" }, take: 1, ...(tripId ? { where: { tripId } } : {}) },
        trips: {
          where: { status: { in: ["BOARDING", "IN_TRANSIT"] }, ...(tripId ? { id: tripId } : {}) },
          include: { route: { include: { stops: { orderBy: { sequence: "asc" } } } } },
          orderBy: { departAt: "asc" },
          take: 1,
        },
      },
    });

    const now = Date.now();
    const vehicles = buses
      .filter((bus) => bus.pings.length > 0)
      .map((bus) => {
        const ping = bus.pings[0];
        const trip = bus.trips[0];
        const stops = trip?.route.stops ?? [];
        const destination = stops.at(-1);
        const distanceKm = destination
          ? haversineKm({ lat: ping.lat, lng: ping.lng }, { lat: destination.lat, lng: destination.lng })
          : null;

        return {
          busId: bus.id,
          plateNumber: bus.plateNumber,
          model: bus.model,
          lat: ping.lat,
          lng: ping.lng,
          speedKph: ping.speedKph,
          heading: ping.heading,
          recordedAt: ping.recordedAt,
          stale: now - ping.recordedAt.getTime() > STALE_AFTER_MS,
          trip: trip
            ? {
                id: trip.id,
                status: trip.status,
                departAt: trip.departAt,
                arriveAt: trip.arriveAt,
                routeCode: trip.route.code,
                origin: trip.route.origin,
                destination: trip.route.destination,
                stops: stops.map((stop) => ({ name: stop.name, lat: stop.lat, lng: stop.lng })),
              }
            : null,
          distanceToDestinationKm: distanceKm === null ? null : Number(distanceKm.toFixed(2)),
          etaMinutes: distanceKm === null ? null : etaMinutes(distanceKm, ping.speedKph),
        };
      });

    return json({ vehicles, generatedAt: new Date().toISOString() });
  } catch (error) {
    return errorResponse(error);
  }
}
