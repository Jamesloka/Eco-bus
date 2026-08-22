import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { createBusSchema } from "@/lib/validation";
import { clientIp, errorResponse, json } from "@/lib/http";
import { audit } from "@/lib/audit";

export async function GET() {
  try {
    await requireRole("OPERATOR");
    const buses = await prisma.bus.findMany({
      include: { driver: { select: { id: true, name: true } }, devices: { select: { id: true, label: true, revoked: true, lastSeenAt: true } } },
      orderBy: { plateNumber: "asc" },
    });
    return json({ buses });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireRole("ADMIN");
    const body = createBusSchema.parse(await request.json());

    const bus = await prisma.bus.create({
      data: {
        plateNumber: body.plateNumber.toUpperCase(),
        model: body.model,
        seatRows: body.seatRows,
        seatColumns: body.seatColumns,
        amenities: body.amenities,
      },
    });

    await audit({ actorId: admin.id, action: "bus.create", entity: "Bus", entityId: bus.id, ip: clientIp(request) });
    return json({ bus }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
