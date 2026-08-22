import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { errorResponse, json } from "@/lib/http";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("OPERATOR");
    const { id } = await params;

    const pings = await prisma.locationPing.findMany({
      where: { busId: id },
      orderBy: { recordedAt: "desc" },
      take: 500,
    });

    return json({ pings });
  } catch (error) {
    return errorResponse(error);
  }
}
