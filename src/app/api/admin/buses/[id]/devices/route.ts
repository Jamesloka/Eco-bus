import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { AppError, clientIp, errorResponse, json } from "@/lib/http";
import { generateDeviceToken } from "@/lib/device";
import { audit } from "@/lib/audit";
import { z } from "zod";

const schema = z.object({ label: z.string().trim().min(2).max(60) });

/** Issues a tracking-device token. The plaintext token is returned exactly once. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    const body = schema.parse(await request.json());

    const bus = await prisma.bus.findUnique({ where: { id } });
    if (!bus) throw new AppError("Bus not found", 404);

    const { token, tokenHash } = generateDeviceToken();
    const device = await prisma.trackingDevice.create({ data: { busId: bus.id, label: body.label, tokenHash } });

    await audit({ actorId: admin.id, action: "device.issue", entity: "TrackingDevice", entityId: device.id, ip: clientIp(request) });

    return json({ device: { id: device.id, label: device.label, busId: device.busId }, token }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
