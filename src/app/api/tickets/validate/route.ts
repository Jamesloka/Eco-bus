import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { validateTicketSchema } from "@/lib/validation";
import { clientIp, errorResponse, json } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { audit } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    const operator = await requireRole("OPERATOR");
    enforceRateLimit(`scan:${operator.id}`, 120, 60_000);

    const body = validateTicketSchema.parse(await request.json());

    const ticket = await prisma.ticket.findUnique({
      where: { serial: body.serial },
      include: {
        bookingSeat: {
          include: { booking: { include: { trip: { include: { route: true, bus: true } } } } },
        },
      },
    });

    if (!ticket) return json({ result: "INVALID", reason: "Ticket not recognised" }, 404);
    if (ticket.status === "USED") {
      return json({ result: "ALREADY_USED", scannedAt: ticket.scannedAt, ticket }, 409);
    }
    if (ticket.status === "VOID" || ticket.bookingSeat.booking.status !== "CONFIRMED") {
      return json({ result: "VOID", reason: "Booking is not confirmed", ticket }, 409);
    }

    const used = await prisma.ticket.update({
      where: { id: ticket.id },
      data: { status: "USED", scannedAt: new Date(), scannedById: operator.id },
      include: {
        bookingSeat: {
          include: { booking: { include: { trip: { include: { route: true, bus: true } } } } },
        },
      },
    });

    await audit({
      actorId: operator.id,
      action: "ticket.scan",
      entity: "Ticket",
      entityId: ticket.id,
      ip: clientIp(request),
    });

    return json({ result: "VALID", ticket: used });
  } catch (error) {
    return errorResponse(error);
  }
}
