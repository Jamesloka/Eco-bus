import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "crypto";

const prisma = new PrismaClient();

type StopSeed = { name: string; lat: number; lng: number; offsetMin: number };

const ROUTES: {
  code: string;
  origin: string;
  destination: string;
  distanceKm: number;
  durationMin: number;
  baseFare: number;
  stops: StopSeed[];
}[] = [
  {
    code: "ECO-NBO-NKR",
    origin: "Nairobi",
    destination: "Nakuru",
    distanceKm: 160,
    durationMin: 180,
    baseFare: 1200,
    stops: [
      { name: "Nairobi CBD Terminal", lat: -1.2864, lng: 36.8172, offsetMin: 0 },
      { name: "Limuru", lat: -1.1103, lng: 36.6425, offsetMin: 45 },
      { name: "Naivasha", lat: -0.7167, lng: 36.4310, offsetMin: 105 },
      { name: "Gilgil", lat: -0.4939, lng: 36.3222, offsetMin: 140 },
      { name: "Nakuru Station", lat: -0.3031, lng: 36.0800, offsetMin: 180 },
    ],
  },
  {
    code: "ECO-NBO-MSA",
    origin: "Nairobi",
    destination: "Mombasa",
    distanceKm: 485,
    durationMin: 480,
    baseFare: 2500,
    stops: [
      { name: "Nairobi CBD Terminal", lat: -1.2864, lng: 36.8172, offsetMin: 0 },
      { name: "Athi River", lat: -1.4565, lng: 36.9784, offsetMin: 40 },
      { name: "Mtito Andei", lat: -2.6890, lng: 38.1670, offsetMin: 210 },
      { name: "Voi", lat: -3.3960, lng: 38.5560, offsetMin: 330 },
      { name: "Mombasa Terminal", lat: -4.0435, lng: 39.6682, offsetMin: 480 },
    ],
  },
  {
    code: "ECO-NBO-KSM",
    origin: "Nairobi",
    destination: "Kisumu",
    distanceKm: 340,
    durationMin: 390,
    baseFare: 1900,
    stops: [
      { name: "Nairobi CBD Terminal", lat: -1.2864, lng: 36.8172, offsetMin: 0 },
      { name: "Naivasha", lat: -0.7167, lng: 36.4310, offsetMin: 105 },
      { name: "Nakuru Station", lat: -0.3031, lng: 36.0800, offsetMin: 180 },
      { name: "Kericho", lat: -0.3689, lng: 35.2831, offsetMin: 300 },
      { name: "Kisumu Terminal", lat: -0.0917, lng: 34.7680, offsetMin: 390 },
    ],
  },
];

const BUSES = [
  { plateNumber: "KDA 001E", model: "Scania Irizar i6", seatRows: 11, seatColumns: 4, amenities: "Wi-Fi · USB charging · Reclining seats" },
  { plateNumber: "KDA 002E", model: "Yutong ZK6122", seatRows: 12, seatColumns: 4, amenities: "Wi-Fi · Air conditioning" },
  { plateNumber: "KDA 003E", model: "Higer KLQ6122", seatRows: 10, seatColumns: 4, amenities: "Air conditioning · Onboard washroom" },
];

async function main() {
  const passwordHash = await bcrypt.hash("EcoBus#2024", 12);

  const [admin, operator, driver, passenger] = await Promise.all([
    upsertUser("admin@ecobus.co.ke", "Amina Odhiambo", "ADMIN", passwordHash),
    upsertUser("operator@ecobus.co.ke", "Brian Kiptoo", "OPERATOR", passwordHash),
    upsertUser("driver@ecobus.co.ke", "Joseph Mwangi", "DRIVER", passwordHash),
    upsertUser("passenger@example.com", "Grace Wanjiru", "PASSENGER", passwordHash),
  ]);

  for (const route of ROUTES) {
    const created = await prisma.route.upsert({
      where: { code: route.code },
      update: {
        origin: route.origin,
        destination: route.destination,
        distanceKm: route.distanceKm,
        durationMin: route.durationMin,
        baseFare: route.baseFare,
      },
      create: {
        code: route.code,
        origin: route.origin,
        destination: route.destination,
        distanceKm: route.distanceKm,
        durationMin: route.durationMin,
        baseFare: route.baseFare,
      },
    });

    await prisma.stop.deleteMany({ where: { routeId: created.id } });
    await prisma.stop.createMany({
      data: route.stops.map((stop, index) => ({
        routeId: created.id,
        name: stop.name,
        lat: stop.lat,
        lng: stop.lng,
        sequence: index,
        offsetMin: stop.offsetMin,
      })),
    });
  }

  for (const bus of BUSES) {
    await prisma.bus.upsert({
      where: { plateNumber: bus.plateNumber },
      update: { model: bus.model, amenities: bus.amenities, driverId: driver.id },
      create: { ...bus, driverId: driver.id },
    });
  }

  const buses = await prisma.bus.findMany({ orderBy: { plateNumber: "asc" } });
  const routes = await prisma.route.findMany({ orderBy: { code: "asc" } });

  // Departures for the next 7 days, plus one trip already in transit for the live map.
  await prisma.trip.deleteMany({ where: { bookings: { none: {} } } });

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let day = 0; day < 7; day += 1) {
    for (const [index, route] of routes.entries()) {
      for (const hour of [7, 13, 21]) {
        const departAt = new Date(today.getTime() + day * 86_400_000 + hour * 3_600_000);
        if (departAt.getTime() < Date.now()) continue;
        await prisma.trip.create({
          data: {
            routeId: route.id,
            busId: buses[(index + day + hour) % buses.length].id,
            departAt,
            arriveAt: new Date(departAt.getTime() + route.durationMin * 60_000),
            fare: route.baseFare,
          },
        });
      }
    }
  }

  const liveRoute = routes.find((route) => route.code === "ECO-NBO-NKR") ?? routes[0];
  const liveTrip = await prisma.trip.create({
    data: {
      routeId: liveRoute.id,
      busId: buses[0].id,
      departAt: new Date(Date.now() - 45 * 60_000),
      arriveAt: new Date(Date.now() + (liveRoute.durationMin - 45) * 60_000),
      fare: liveRoute.baseFare,
      status: "IN_TRANSIT",
    },
  });

  const stops = await prisma.stop.findMany({ where: { routeId: liveRoute.id }, orderBy: { sequence: "asc" } });
  await prisma.locationPing.create({
    data: {
      busId: buses[0].id,
      tripId: liveTrip.id,
      lat: stops[1].lat,
      lng: stops[1].lng,
      speedKph: 72,
      heading: 300,
    },
  });

  const tokens: string[] = [];
  for (const bus of buses) {
    const existing = await prisma.trackingDevice.findFirst({ where: { busId: bus.id } });
    if (existing) continue;
    const token = randomBytes(24).toString("base64url");
    await prisma.trackingDevice.create({
      data: {
        busId: bus.id,
        label: `${bus.plateNumber} onboard unit`,
        tokenHash: createHash("sha256").update(token).digest("hex"),
      },
    });
    tokens.push(`${bus.plateNumber}: ${token}`);
  }

  console.log("Seed complete.");
  console.log("Accounts (password EcoBus#2024):");
  for (const user of [admin, operator, driver, passenger]) console.log(`  ${user.role.padEnd(9)} ${user.email}`);
  if (tokens.length > 0) {
    console.log("Tracking device tokens (stored hashed, shown once):");
    for (const token of tokens) console.log(`  ${token}`);
  }
}

async function upsertUser(email: string, name: string, role: string, passwordHash: string) {
  return prisma.user.upsert({
    where: { email },
    update: { name, role },
    create: { email, name, role, passwordHash },
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
