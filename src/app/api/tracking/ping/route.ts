import { prisma } from "@/lib/prisma";
import { pingSchema } from "@/lib/validation";
import { errorResponse, json } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { authenticateDevice } from "@/lib/device";

/** GPS ingest for on-bus devices. Authenticated with a per-device bearer token. */
export async function POST(request: Request) {
  try {
    const device = await authenticateDevice(request);
    enforceRateLimit(`ping:${device.id}`, 120, 60_000);

    const body = pingSchema.parse(await request.json());

    const ping = await prisma.locationPing.create({
      data: {
        busId: device.busId,
        tripId: body.tripId ?? null,
        lat: body.lat,
        lng: body.lng,
        speedKph: body.speedKph,
        heading: body.heading,
        recordedAt: body.recordedAt ? new Date(body.recordedAt) : new Date(),
      },
    });

    await prisma.trackingDevice.update({ where: { id: device.id }, data: { lastSeenAt: new Date() } });

    return json({ ok: true, pingId: ping.id }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
