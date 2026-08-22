import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { paySchema } from "@/lib/validation";
import { AppError, clientIp, errorResponse, json } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { isHoldExpired, ticketSerial } from "@/lib/booking";
import { audit } from "@/lib/audit";
import { randomUUID } from "crypto";

/**
 * Payment stub: swap the `providerToken` check for a real PSP charge (Stripe / M-Pesa / Paystack).
 * The route only ever sees a provider token, never raw card details.
 */
export async function POST(request: Request, { params }: { params: Promise<{ reference: string }> }) {
  try {
    const user = await requireUser();
    const { reference } = await params;
    enforceRateLimit(`pay:${user.id}`, 10, 60_000);

    const body = paySchema.parse(await request.json());

    const booking = await prisma.booking.findUnique({
      where: { reference },
      include: { seats: true },
    });
    if (!booking || booking.userId !== user.id) throw new AppError("Booking not found", 404);
    if (booking.status === "CONFIRMED") return json({ booking });
    if (booking.status !== "HELD" || isHoldExpired(booking)) {
      throw new AppError("This booking hold has expired. Please select seats again.", 409);
    }

    const paymentRef = `PAY-${body.method}-${randomUUID()}`;

    const confirmed = await prisma.$transaction(async (tx) => {
      await tx.ticket.createMany({
        data: booking.seats.map((seat) => ({ bookingSeatId: seat.id, serial: ticketSerial() })),
      });
      return tx.booking.update({
        where: { id: booking.id },
        data: { status: "CONFIRMED", paymentRef, paidAt: new Date() },
        include: { seats: { include: { ticket: true } } },
      });
    });

    await audit({
      actorId: user.id,
      action: "booking.paid",
      entity: "Booking",
      entityId: booking.id,
      metadata: { method: body.method, amount: booking.totalAmount },
      ip: clientIp(request),
    });

    return json({ booking: confirmed });
  } catch (error) {
    return errorResponse(error);
  }
}
