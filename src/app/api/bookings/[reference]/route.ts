import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { AppError, errorResponse, json } from "@/lib/http";
import { hasAtLeast } from "@/lib/roles";
import { releaseExpiredHolds } from "@/lib/trips";

export async function GET(_request: Request, { params }: { params: Promise<{ reference: string }> }) {
  try {
    const user = await requireUser();
    const { reference } = await params;
    await releaseExpiredHolds();

    const booking = await prisma.booking.findUnique({
      where: { reference },
      include: {
        seats: { include: { ticket: true } },
        trip: { include: { route: { include: { stops: true } }, bus: true } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!booking) throw new AppError("Booking not found", 404);
    if (booking.userId !== user.id && !hasAtLeast(user.role, "OPERATOR")) {
      throw new AppError("Booking not found", 404);
    }

    return json({ booking });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ reference: string }> }) {
  try {
    const user = await requireUser();
    const { reference } = await params;

    const booking = await prisma.booking.findUnique({ where: { reference } });
    if (!booking) throw new AppError("Booking not found", 404);
    if (booking.userId !== user.id && !hasAtLeast(user.role, "OPERATOR")) {
      throw new AppError("Booking not found", 404);
    }
    if (booking.status === "CANCELLED") return json({ ok: true });

    await prisma.$transaction([
      prisma.bookingSeat.deleteMany({ where: { bookingId: booking.id } }),
      prisma.booking.update({ where: { id: booking.id }, data: { status: "CANCELLED" } }),
    ]);

    return json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
