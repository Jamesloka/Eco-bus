import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { clientIp, errorResponse, json } from "@/lib/http";
import { audit } from "@/lib/audit";
import { z } from "zod";

const schema = z.object({
  status: z.enum(["SCHEDULED", "BOARDING", "IN_TRANSIT", "COMPLETED", "CANCELLED"]),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const operator = await requireRole("OPERATOR");
    const { id } = await params;
    const body = schema.parse(await request.json());

    const trip = await prisma.trip.update({ where: { id }, data: { status: body.status } });
    await audit({
      actorId: operator.id,
      action: "trip.status",
      entity: "Trip",
      entityId: trip.id,
      metadata: { status: body.status },
      ip: clientIp(request),
    });

    return json({ trip });
  } catch (error) {
    return errorResponse(error);
  }
}
