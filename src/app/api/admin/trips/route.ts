import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createTripSchema } from "@/lib/validation";
import { AppError, clientIp, errorResponse, json } from "@/lib/http";
import { audit } from "@/lib/audit";

export async function GET() {
  try {
    await requireRole("OPERATOR");
    const trips = await prisma.trip.findMany({
      include: { route: true, bus: true, _count: { select: { seats: true } } },
      orderBy: { departAt: "asc" },
      take: 100,
    });
    return json({ trips });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireRole("ADMIN");
    const body = createTripSchema.parse(await request.json());

    const [route, bus] = await Promise.all([
      prisma.route.findUnique({ where: { id: body.routeId } }),
      prisma.bus.findUnique({ where: { id: body.busId } }),
    ]);
    if (!route) throw new AppError("Route not found", 404);
    if (!bus) throw new AppError("Bus not found", 404);

    const departAt = new Date(body.departAt);
    const trip = await prisma.trip.create({
      data: {
        routeId: route.id,
        busId: bus.id,
        departAt,
        arriveAt: new Date(departAt.getTime() + route.durationMin * 60 * 1000),
        fare: body.fare,
      },
      include: { route: true, bus: true },
    });

    await audit({ actorId: admin.id, action: "trip.create", entity: "Trip", entityId: trip.id, ip: clientIp(request) });
    return json({ trip }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
