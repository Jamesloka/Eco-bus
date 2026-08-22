/**
 * Drives every in-transit trip along its route and posts GPS pings to the
 * tracking API, standing in for the on-bus hardware during demos.
 *
 * Usage: npm run simulate -- [--base http://localhost:3000] [--interval 5]
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "crypto";
import { bearing, haversineKm, pointAlongPath } from "../src/lib/geo";

const prisma = new PrismaClient();

const args = process.argv.slice(2);
const baseUrl = readFlag("--base") ?? "http://localhost:3000";
const intervalSeconds = Number(readFlag("--interval") ?? 5);

async function main() {
  const trips = await prisma.trip.findMany({
    where: { status: { in: ["BOARDING", "IN_TRANSIT"] } },
    include: { route: { include: { stops: { orderBy: { sequence: "asc" } } } }, bus: true },
  });

  if (trips.length === 0) {
    console.log("No boarding/in-transit trips. Run `npm run seed` first.");
    return;
  }

  const runners = await Promise.all(
    trips.map(async (trip) => ({
      trip,
      token: await ensureDeviceToken(trip.busId, trip.bus.plateNumber),
      path: trip.route.stops.map((stop) => ({ lat: stop.lat, lng: stop.lng })),
    })),
  );

  console.log(`Simulating ${runners.length} bus(es) against ${baseUrl}. Ctrl+C to stop.`);

  for (;;) {
    for (const runner of runners) {
      const total = runner.trip.arriveAt.getTime() - runner.trip.departAt.getTime();
      const elapsed = Date.now() - runner.trip.departAt.getTime();
      const fraction = Math.min(1, Math.max(0, elapsed / total));
      const { point, heading } = pointAlongPath(runner.path, fraction);
      const speedKph = fraction >= 1 ? 0 : 60 + Math.random() * 25;

      const response = await fetch(`${baseUrl}/api/tracking/ping`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${runner.token}` },
        body: JSON.stringify({
          lat: Number(point.lat.toFixed(5)),
          lng: Number(point.lng.toFixed(5)),
          speedKph: Number(speedKph.toFixed(1)),
          heading: Number(heading.toFixed(1)),
          tripId: runner.trip.id,
        }),
      });

      const remainingKm = haversineKm(point, runner.path[runner.path.length - 1]).toFixed(1);
      console.log(
        `${runner.trip.bus.plateNumber} ${(fraction * 100).toFixed(0)}% · ${remainingKm} km to go · ` +
          `heading ${bearing(point, runner.path[runner.path.length - 1]).toFixed(0)}° · ${response.status}`,
      );
    }

    await new Promise((resolve) => setTimeout(resolve, intervalSeconds * 1000));
  }
}

async function ensureDeviceToken(busId: string, plateNumber: string): Promise<string> {
  // Stored tokens are hashed, so the simulator provisions its own device per bus.
  const label = `${plateNumber} simulator`;
  const token = randomBytes(24).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");

  await prisma.trackingDevice.deleteMany({ where: { busId, label } });
  await prisma.trackingDevice.create({ data: { busId, label, tokenHash } });
  return token;
}

function readFlag(name: string): string | undefined {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
