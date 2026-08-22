import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { errorResponse, json } from "@/lib/http";
import { releaseExpiredHolds } from "@/lib/trips";

export async function GET() {
  try {
    await requireRole("OPERATOR");
    await releaseExpiredHolds();

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [buses, activeTrips, confirmedToday, revenue, ticketsScanned] = await Promise.all([
      prisma.bus.count({ where: { status: "ACTIVE" } }),
      prisma.trip.count({ where: { status: { in: ["BOARDING", "IN_TRANSIT"] } } }),
      prisma.booking.count({ where: { status: "CONFIRMED", createdAt: { gte: startOfDay } } }),
      prisma.booking.aggregate({
        _sum: { totalAmount: true },
        where: { status: "CONFIRMED", paidAt: { gte: startOfDay } },
      }),
      prisma.ticket.count({ where: { status: "USED", scannedAt: { gte: startOfDay } } }),
    ]);

    return json({
      buses,
      activeTrips,
      confirmedToday,
      revenueToday: revenue._sum.totalAmount ?? 0,
      ticketsScannedToday: ticketsScanned,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
